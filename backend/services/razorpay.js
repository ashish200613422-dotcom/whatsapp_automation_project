import crypto from "node:crypto";
import axios from "axios";
import config from "../core/config.js";
import Contact from "../models/contacts.js";
import RazorpayPaymentLink from "../models/RazorpayPaymentLink.js";
import ProviderWebhookEvent from "../models/ProviderWebhookEvent.js";
import IntegrationLog from "../models/IntegrationLog.js";
import { recordContactCommerceEvent } from "./contactCommerce.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const paymentProviderConfigured = () => Boolean(config.RAZORPAY_KEY_ID && config.RAZORPAY_KEY_SECRET && config.RAZORPAY_WEBHOOK_SECRET);

export const createRazorpayPaymentLink = async ({ workspaceId, memberId, contactId, externalId, amount, description }) => {
  if (!paymentProviderConfigured()) throw invalid("Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET to enable payment links", 503);
  const contact = await Contact.findOne({ _id: contactId, userId: workspaceId }).select("name phone email").lean();
  if (!contact) throw invalid("Contact not found", 404);
  const key = String(externalId || "").trim();
  if (!key || key.length > 120) throw invalid("Provide an externalId up to 120 characters for idempotency");
  const rupees = Number(amount);
  if (!Number.isFinite(rupees) || rupees <= 0 || rupees > 10_000_000) throw invalid("Amount must be greater than zero and at most ₹1 crore");
  const paise = Math.round(rupees * 100);
  if (!Number.isSafeInteger(paise) || Math.abs(paise / 100 - rupees) > 0.000001) throw invalid("Amount must have at most two decimal places");
  const cleanDescription = String(description || "").trim().slice(0, 200);
  const existing = await RazorpayPaymentLink.findOne({ userId: workspaceId, externalId: key }).lean();
  if (existing) {
    if (String(existing.contactId) !== String(contact._id) || existing.amount !== rupees || existing.description !== cleanDescription) throw invalid("externalId is already used for a different payment link", 409);
    if (existing.status === "unknown" || existing.status === "creating") throw invalid("Payment link creation has an unconfirmed provider outcome; check Razorpay before creating another link", 409);
    return { paymentLink: existing, duplicate: true };
  }
  const record = await RazorpayPaymentLink.create({ userId: workspaceId, contactId: contact._id, createdBy: memberId, externalId: key, amount: rupees, currency: "INR", description: cleanDescription, status: "creating" });
  try {
    const customer = { name: contact.name || "Customer", contact: `+${contact.phone}`, ...(contact.email ? { email: contact.email } : {}) };
    const response = await axios.post("https://api.razorpay.com/v1/payment_links", {
      amount: paise,
      currency: "INR",
      reference_id: String(record._id),
      description: cleanDescription || "Payment request",
      customer,
      notify: { sms: false, email: false },
      reminder_enable: false,
    }, { auth: { username: config.RAZORPAY_KEY_ID, password: config.RAZORPAY_KEY_SECRET }, timeout: 15_000 });
    record.providerLinkId = String(response.data.id || "");
    record.shortUrl = String(response.data.short_url || "");
    record.status = "created";
    await record.save();
    await IntegrationLog.create({ workspaceId, direction: "configuration", eventType: "razorpay.payment_link", externalId: key, status: "created", message: "Razorpay payment link created" });
    return { paymentLink: record, duplicate: false };
  } catch (error) {
    const ambiguous = !error.response;
    record.status = ambiguous ? "unknown" : "failed";
    await record.save().catch(() => {});
    await IntegrationLog.create({ workspaceId, direction: "configuration", eventType: "razorpay.payment_link", externalId: key, status: ambiguous ? "unknown" : "failed", message: ambiguous ? "Razorpay link creation outcome could not be confirmed" : "Razorpay rejected payment link creation" }).catch(() => {});
    throw Object.assign(new Error(error.response?.data?.error?.description || (ambiguous ? "Razorpay payment link outcome is unknown; check the provider dashboard before retrying" : "Razorpay could not create the payment link")), { statusCode: ambiguous ? 502 : error.response?.status || 502 });
  }
};

export const listRazorpayPaymentLinks = async (workspaceId, { page = 1, limit = 50, contactId } = {}) => {
  const pageNumber = Number(page), pageSize = Number(limit);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw invalid("page must be positive and limit must be between 1 and 100");
  const filter = { userId: workspaceId };
  if (contactId) filter.contactId = contactId;
  const [paymentLinks, total] = await Promise.all([RazorpayPaymentLink.find(filter).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(), RazorpayPaymentLink.countDocuments(filter)]);
  return { paymentLinks, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } };
};

const isValidSignature = (body, signature) => {
  if (!Buffer.isBuffer(body) || !signature || !config.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto.createHmac("sha256", config.RAZORPAY_WEBHOOK_SECRET).update(body).digest();
  let actual;
  try { actual = Buffer.from(signature, "hex"); } catch { return false; }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
};

export const receiveRazorpayWebhook = async ({ rawBody, signature, eventId, body }) => {
  if (!isValidSignature(rawBody, signature)) throw invalid("Invalid Razorpay webhook signature", 401);
  if (!eventId || String(eventId).length > 200) throw invalid("Razorpay event ID is required", 400);
  if (!["payment_link.paid", "payment_link.cancelled", "payment_link.expired"].includes(body?.event)) return { accepted: true, ignored: true };
  const entity = body.payload?.payment_link?.entity;
  if (!entity?.id) throw invalid("Razorpay webhook is missing its payment link", 400);
  const link = await RazorpayPaymentLink.findOne({ providerLinkId: String(entity.id) });
  if (!link) return { accepted: true, ignored: true };
  if (await ProviderWebhookEvent.exists({ provider: "razorpay", externalEventId: String(eventId) })) return { accepted: true, duplicate: true };
  if (body.event === "payment_link.paid") {
    const payment = body.payload?.payment?.entity;
    const amountPaise = Number(payment?.amount || entity.amount_paid || entity.amount || 0);
    const amount = amountPaise / 100;
    const paidAt = payment?.created_at ? new Date(Number(payment.created_at) * 1000) : new Date();
    await recordContactCommerceEvent(String(link.userId), link.contactId, {
      type: "payment", externalId: `razorpay:${String(payment?.id || entity.id)}`, eventName: "Razorpay payment received", status: "paid", amount, currency: String(payment?.currency || entity.currency || "INR").toUpperCase(), occurredAt: Number.isNaN(paidAt.getTime()) ? new Date() : paidAt,
      metadata: { provider: "razorpay", paymentLinkId: String(entity.id), referenceId: String(entity.reference_id || "") },
    });
    link.status = "paid"; link.paidAt = Number.isNaN(paidAt.getTime()) ? new Date() : paidAt; link.providerPaymentId = String(payment?.id || "");
  } else link.status = body.event.endsWith("cancelled") ? "cancelled" : "expired";
  await link.save();
  await ProviderWebhookEvent.create({ provider: "razorpay", externalEventId: String(eventId) });
  await IntegrationLog.create({ workspaceId: link.userId, direction: "inbound", eventType: `razorpay.${body.event}`, externalId: String(entity.id), status: "accepted", message: "Razorpay payment link status reconciled" });
  return { accepted: true, status: link.status };
};
