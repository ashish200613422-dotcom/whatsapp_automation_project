import crypto from "node:crypto";
import ShopifyStore from "../models/ShopifyStore.js";
import IntegrationLog from "../models/IntegrationLog.js";
import Contact from "../models/contacts.js";
import CommerceOrder from "../models/CommerceOrder.js";
import CommerceProduct from "../models/CommerceProduct.js";
import CommerceCheckout from "../models/CommerceCheckout.js";
import WhatsAppAccount from "../models/whatsappAccount.js";
import { encryptToken, decryptToken } from "../utils/tokenEncryption.js";
import { recordContactCommerceEvent } from "./contactCommerce.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const normalizePhone = (value) => String(value || "").replace(/\D/g, "");
const shopifyEventId = (storeId, orderId, event) => `shopify:${storeId}:${crypto.createHash("sha256").update(`${orderId}:${event}`).digest("hex").slice(0, 40)}`;
const validateDomain = (value) => {
  const domain = String(value || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw invalid("Shopify store must be a valid <store>.myshopify.com domain");
  return domain;
};

export const listShopifyStores = (workspaceId) => ShopifyStore.find({ userId: workspaceId }).sort({ createdAt: -1 });

export const createShopifyStore = async ({ workspaceId, memberId, shopDomain, webhookSecret, phoneNumberId }) => {
  const domain = validateDomain(shopDomain);
  const secret = String(webhookSecret || "");
  if (secret.length < 16 || secret.length > 256) throw invalid("Shopify webhook signing secret must contain 16 to 256 characters");
  const account = phoneNumberId ? await WhatsAppAccount.findOne({ userId: workspaceId, phoneNumberId, status: "CONNECTED" }).select("_id").lean() : null;
  if (phoneNumberId && !account) throw invalid("Choose a connected WhatsApp account in this workspace");
  try {
    return await ShopifyStore.create({ userId: workspaceId, connectedBy: memberId, shopDomain: domain, phoneNumberId: phoneNumberId || null, webhookSecretEncrypted: encryptToken(secret) });
  } catch (error) {
    if (error.code === 11000) throw invalid("This Shopify store is already connected to the workspace", 409);
    throw error;
  }
};

export const updateShopifyStore = async (workspaceId, storeId, input = {}) => {
  const store = await ShopifyStore.findOne({ _id: storeId, userId: workspaceId });
  if (!store) return null;
  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") throw invalid("active must be a boolean");
    store.active = input.active;
  }
  if (input.phoneNumberId !== undefined) {
    const phoneNumberId = input.phoneNumberId ? String(input.phoneNumberId) : null;
    if (phoneNumberId && !await WhatsAppAccount.exists({ userId: workspaceId, phoneNumberId, status: "CONNECTED" })) throw invalid("Choose a connected WhatsApp account in this workspace");
    store.phoneNumberId = phoneNumberId;
  }
  if (input.webhookSecret !== undefined) {
    const secret = String(input.webhookSecret);
    if (secret.length < 16 || secret.length > 256) throw invalid("Shopify webhook signing secret must contain 16 to 256 characters");
    store.webhookSecretEncrypted = encryptToken(secret);
  }
  return store.save();
};

export const deleteShopifyStore = async (workspaceId, storeId) => Boolean(await ShopifyStore.findOneAndDelete({ _id: storeId, userId: workspaceId }));

const validSignature = (body, secret, signature) => {
  if (!Buffer.isBuffer(body) || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(body).digest();
  let actual;
  try { actual = Buffer.from(signature, "base64"); } catch { return false; }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

const resolveShopifyContact = async (store, body) => {
  const phone = normalizePhone(body.phone || body.customer?.phone || body.billing_address?.phone || body.shipping_address?.phone);
  const email = String(body.email || body.customer?.email || "").trim().toLowerCase();
  let contact = phone ? await Contact.findOne({ userId: store.userId, phone }) : null;
  if (!contact && email) contact = await Contact.findOne({ userId: store.userId, email });
  if (!contact && phone) {
    const firstName = String(body.customer?.first_name || body.billing_address?.first_name || "").trim();
    const lastName = String(body.customer?.last_name || body.billing_address?.last_name || "").trim();
    try { contact = await Contact.create({ userId: store.userId, phone, email, name: [firstName, lastName].filter(Boolean).join(" "), source: "shopify", optedIn: false, optedOut: false }); }
    catch (error) { if (error.code !== 11000) throw error; contact = await Contact.findOne({ userId: store.userId, phone }); }
  }
  return contact;
};

const saveNormalizedOrder = async ({ store, contact, body, occurredAt, orderStatus, amount, currency }) => {
  const rawItems = Array.isArray(body.line_items) ? body.line_items.slice(0, 100) : [];
  const items = await Promise.all(rawItems.map(async (line) => {
    const productExternalId = String(line.variant_id || line.product_id || line.id || "").trim();
    let product = null;
    if (productExternalId) {
      product = await CommerceProduct.findOneAndUpdate(
        { userId: store.userId, storeId: store._id, externalProductId: productExternalId },
        { $set: { title: String(line.title || "").slice(0, 300), sku: String(line.sku || "").slice(0, 120), updatedFromStoreAt: occurredAt }, $setOnInsert: { source: "shopify" } },
        { upsert: true, new: true, runValidators: true },
      );
    }
    const quantity = Math.max(1, Math.min(10_000, Math.trunc(Number(line.quantity) || 1)));
    const unitPrice = Number(line.price);
    return { productId: product?._id || null, title: String(line.title || "").slice(0, 300), sku: String(line.sku || "").slice(0, 120), quantity, unitPrice: Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : null };
  }));
  return CommerceOrder.findOneAndUpdate(
    { userId: store.userId, storeId: store._id, externalOrderId: String(body.id) },
    { $set: { contactId: contact._id, orderNumber: String(body.name || "").slice(0, 80), status: orderStatus, financialStatus: String(body.financial_status || "").slice(0, 40), fulfillmentStatus: String(body.fulfillment_status || "").slice(0, 40), total: amount, currency: currency || null, occurredAt, items }, $setOnInsert: { source: "shopify" } },
    { upsert: true, new: true, runValidators: true },
  );
};

export const receiveShopifyOrderWebhook = async ({ storeId, shopDomain, topic, signature, rawBody, body }) => {
  const store = await ShopifyStore.findOne({ _id: storeId, active: true }).select("+webhookSecretEncrypted");
  if (!store) throw invalid("Shopify store connection not found", 404);
  if (String(shopDomain || "").toLowerCase() !== store.shopDomain) throw invalid("Shopify store header does not match the connected store", 401);
  if (!validSignature(rawBody, decryptToken(store.webhookSecretEncrypted), signature)) throw invalid("Invalid Shopify webhook signature", 401);
  if (!["orders/create", "orders/paid", "orders/fulfilled", "orders/cancelled", "checkouts/create", "checkouts/update"].includes(topic)) throw invalid("Unsupported Shopify webhook topic", 400);
  if (topic.startsWith("checkouts/")) {
    const checkoutId = String(body?.id || "").trim();
    if (!checkoutId || checkoutId.length > 80) throw invalid("Shopify checkout payload has no valid ID");
    const contact = await resolveShopifyContact(store, body);
    if (!contact) {
      await IntegrationLog.create({ workspaceId: store.userId, direction: "inbound", eventType: `shopify.${topic}`, externalId: checkoutId, status: "accepted", message: "Checkout received without a phone-linked workspace contact; no cart recovery will be sent" });
      return { accepted: true, ignored: true, reason: "A phone number or existing email-matched contact is required" };
    }
    const amount = body.total_price === undefined ? null : Number(body.total_price);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw invalid("Shopify checkout total must be a non-negative amount");
    const currency = amount === null ? null : String(body.currency || "").toUpperCase();
    const checkoutAt = new Date(body.updated_at || body.created_at || Date.now());
    if (Number.isNaN(checkoutAt.getTime())) throw invalid("Shopify checkout timestamp is invalid");
    const externalCheckoutId = String(body.token || checkoutId);
    const previous = await CommerceCheckout.findOne({ userId: store.userId, storeId: store._id, externalCheckoutId }).select("status").lean();
    const completed = Boolean(body.completed_at || body.order_id);
    const status = completed ? "recovered" : previous?.status === "abandoned" || previous?.status === "recovered" ? previous.status : "active";
    const tokenHash = crypto.createHash("sha256").update(externalCheckoutId).digest("hex");
    const itemSummary = (Array.isArray(body.line_items) ? body.line_items : []).slice(0, 50).map((item) => ({ productId: String(item.product_id || ""), title: String(item.title || "").slice(0, 200), quantity: Math.max(1, Math.min(10_000, Math.trunc(Number(item.quantity) || 1))), sku: String(item.sku || "").slice(0, 80) }));
    await CommerceCheckout.findOneAndUpdate(
      { userId: store.userId, storeId: store._id, externalCheckoutId },
      { $set: { contactId: contact._id, checkoutTokenHash: tokenHash, status, total: amount, currency: currency || null, checkoutUrl: String(body.abandoned_checkout_url || body.checkout_url || "").slice(0, 2048), items: itemSummary, abandonAt: status === "active" ? new Date(checkoutAt.getTime() + 60 * 60_000) : null } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    await IntegrationLog.create({ workspaceId: store.userId, direction: "inbound", eventType: `shopify.${topic}`, externalId: checkoutId, status: "accepted", message: completed ? "Checkout recovery recorded" : "Checkout saved for delayed abandonment check" });
    return { accepted: true, checkoutStatus: status, contactId: String(contact._id) };
  }
  const orderId = String(body?.id || "").trim();
  if (!orderId || orderId.length > 80) throw invalid("Shopify order payload has no valid order ID");
  const contact = await resolveShopifyContact(store, body);
  if (!contact) {
    await IntegrationLog.create({ workspaceId: store.userId, direction: "inbound", eventType: `shopify.${topic}`, externalId: orderId, status: "accepted", message: "Order received without a phone-linked workspace contact; no contact was created" });
    return { accepted: true, ignored: true, reason: "A phone number or existing email-matched contact is required to link commerce events" };
  }
  const amount = body.total_price === undefined ? null : Number(body.total_price);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw invalid("Shopify order total must be a non-negative amount");
  const currency = amount === null ? null : String(body.currency || "").toUpperCase();
  const occurredAt = body.processed_at || body.created_at || new Date().toISOString();
  if (body.checkout_id) await CommerceCheckout.updateMany({ userId: store.userId, storeId: store._id, externalCheckoutId: String(body.checkout_token || body.checkout_id), status: { $in: ["active", "abandoned"] } }, { $set: { status: "recovered", abandonAt: null } });
  const orderExternalId = shopifyEventId(store._id, orderId, topic);
  const orderStatus = topic === "orders/paid" ? "paid" : topic === "orders/fulfilled" ? "fulfilled" : topic === "orders/cancelled" ? "cancelled" : String(body.financial_status || "created");
  await saveNormalizedOrder({ store, contact, body, occurredAt, orderStatus, amount, currency });
  const order = await recordContactCommerceEvent(String(store.userId), contact._id, {
    type: "order", externalId: orderExternalId, eventName: topic.replace("orders/", "Shopify order "), status: orderStatus, amount, currency, occurredAt,
    metadata: { shopDomain: store.shopDomain, orderNumber: String(body.name || ""), financialStatus: String(body.financial_status || ""), fulfillmentStatus: String(body.fulfillment_status || ""), workflowPhoneNumberId: store.phoneNumberId || null },
  });
  let payment = null;
  if (topic === "orders/paid") {
    payment = await recordContactCommerceEvent(String(store.userId), contact._id, {
      type: "payment", externalId: shopifyEventId(store._id, orderId, "payment"), eventName: "Shopify order paid", status: "paid", amount, currency, occurredAt,
      metadata: { shopDomain: store.shopDomain, orderNumber: String(body.name || ""), workflowEventId: orderExternalId, workflowPhoneNumberId: store.phoneNumberId || null },
    });
  }
  await IntegrationLog.create({ workspaceId: store.userId, direction: "inbound", eventType: `shopify.${topic}`, externalId: orderId, status: "accepted", message: "Shopify order event normalized into contact commerce timeline" });
  return { accepted: true, duplicate: order.duplicate && (!payment || payment.duplicate), contactId: String(contact._id) };
};
