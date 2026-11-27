import CommerceCheckout from "../models/CommerceCheckout.js";
import Contact from "../models/contacts.js";
import IntegrationLog from "../models/IntegrationLog.js";
import ShopifyStore from "../models/ShopifyStore.js";
import { enqueueIntegrationEvent } from "../services/integrations.js";
import { processWorkflowEvent } from "../services/workflowEngine.js";

let draining = false;

export const startCommerceWorker = () => {
  const drain = async () => {
    if (draining) return;
    draining = true;
    try {
      const now = new Date();
      const due = await CommerceCheckout.find({ status: "active", abandonAt: { $lte: now } }).sort({ abandonAt: 1 }).limit(50).lean();
      for (const candidate of due) {
        const claimed = await CommerceCheckout.findOneAndUpdate(
          { _id: candidate._id, status: "active", abandonAt: { $lte: now } },
          { $set: { status: "abandoned", abandonedAt: now, abandonAt: null } },
          { new: true },
        ).lean();
        if (!claimed) continue;
        const [store, contact] = await Promise.all([
          ShopifyStore.findOne({ _id: claimed.storeId, userId: claimed.userId, active: true }).select("shopDomain phoneNumberId").lean(),
          Contact.findOne({ _id: claimed.contactId, userId: claimed.userId }).select("phone").lean(),
        ]);
        if (!store || !contact) {
          await IntegrationLog.create({ workspaceId: claimed.userId, direction: "inbound", eventType: "commerce.cart_abandoned", externalId: String(claimed._id), status: "failed", message: "Abandoned checkout has no active store connection or linked contact" });
          continue;
        }
        const eventId = `shopify:${store._id}:${claimed.checkoutTokenHash.slice(0, 40)}:abandoned`;
        const eventData = { checkoutId: String(claimed._id), shopDomain: store.shopDomain, checkoutUrl: claimed.checkoutUrl, total: claimed.total, currency: claimed.currency, items: claimed.items, abandonedAt: now };
        if (store.phoneNumberId) await processWorkflowEvent({ userId: claimed.userId, phoneNumberId: store.phoneNumberId, customerNumber: contact.phone, eventType: "cart_abandoned", eventId, messageText: "Abandoned checkout", eventData });
        await enqueueIntegrationEvent(String(claimed.userId), "commerce.cart_abandoned", eventId, { event: "commerce.cart_abandoned", externalId: eventId, contact: { id: String(contact._id), phone: contact.phone }, ...eventData });
        await IntegrationLog.create({ workspaceId: claimed.userId, direction: "inbound", eventType: "commerce.cart_abandoned", externalId: eventId, status: "accepted", message: store.phoneNumberId ? "Abandoned checkout queued for commerce workflows and subscribed endpoints" : "Abandoned checkout queued for subscribed endpoints; no WhatsApp account is selected" });
      }
    } catch (error) { console.error("Commerce worker error:", error.message); }
    finally { draining = false; }
  };
  void drain();
  setInterval(() => void drain(), 15_000);
};
