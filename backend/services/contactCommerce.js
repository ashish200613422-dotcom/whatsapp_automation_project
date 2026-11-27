import { isDeepStrictEqual } from "node:util";
import Contact from "../models/contacts.js";
import ContactCommerceEvent from "../models/ContactCommerceEvent.js";
import { enqueueIntegrationEvent } from "./integrations.js";
import { processWorkflowEvent } from "./workflowEngine.js";
import WhatsAppAccount from "../models/whatsappAccount.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });

export const recordContactCommerceEvent = async (userId, contactId, input = {}) => {
  const contact = await Contact.findOne({ _id: contactId, userId }).select("_id phone").lean();
  if (!contact) throw invalid("Contact not found", 404);
  const type = input.type;
  if (!["order", "payment"].includes(type)) throw invalid("Event type must be order or payment");
  const externalId = String(input.externalId || "").trim();
  if (!externalId || externalId.length > 120) throw invalid("Provide an externalId up to 120 characters for idempotency");
  const amount = input.amount === undefined || input.amount === null || input.amount === "" ? null : Number(input.amount);
  if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw invalid("Amount must be a finite non-negative number");
  const currency = input.currency ? String(input.currency).trim().toUpperCase() : null;
  if (amount !== null && !/^[A-Z]{3}$/.test(currency || "")) throw invalid("Provide a three-letter ISO currency when an amount is supplied");
  if (amount === null && currency) throw invalid("Currency requires an amount");
  const hasOccurredAt = input.occurredAt !== undefined;
  const occurredAt = hasOccurredAt ? new Date(input.occurredAt) : new Date();
  if (Number.isNaN(occurredAt.getTime())) throw invalid("occurredAt must be a valid date");
  const eventName = String(input.eventName || type).trim();
  const status = String(input.status || "recorded").trim();
  if (input.eventName !== undefined && typeof input.eventName !== "string") throw invalid("eventName must be text");
  if (input.status !== undefined && typeof input.status !== "string") throw invalid("status must be text");
  if (!eventName || eventName.length > 100 || !status || status.length > 40) throw invalid("Event name or status is invalid");
  const metadata = input.metadata ?? {};
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata) || Buffer.byteLength(JSON.stringify(metadata)) > 5000) throw invalid("metadata must be an object no larger than 5 KB");

  const value = { userId, contactId: contact._id, phone: contact.phone, externalId, type, eventName, status, amount, currency, occurredAt, metadata };
  const enqueue = (event) => enqueueIntegrationEvent(userId, `contact.${event.type}`, externalId, {
    event: `contact.${event.type}`,
    externalId: event.externalId,
    contact: { id: String(contact._id), phone: contact.phone },
    eventName: event.eventName,
    status: event.status,
    amount: event.amount,
    currency: event.currency,
    occurredAt: event.occurredAt,
    metadata: event.metadata,
  });
  const enqueueWorkflow = async (event) => {
    const eventType = event.type === "payment" ? (event.metadata?.shopDomain ? "order_paid" : "payment_received") : event.status === "paid" ? "order_paid"
      : event.status === "fulfilled" ? "order_fulfilled"
        : event.status === "cancelled" ? "order_cancelled" : "order_created";
    const accountFilter = { userId, status: "CONNECTED" };
    if (event.metadata?.workflowPhoneNumberId) accountFilter.phoneNumberId = event.metadata.workflowPhoneNumberId;
    const account = await WhatsAppAccount.findOne(accountFilter).select("phoneNumberId").lean();
    if (!account) return;
    await processWorkflowEvent({ userId, phoneNumberId: account.phoneNumberId, customerNumber: contact.phone, eventType, eventId: event.metadata?.workflowEventId || externalId, messageText: event.eventName, eventData: { commerceEventId: String(event._id), type: event.type, status: event.status, amount: event.amount, currency: event.currency, occurredAt: event.occurredAt } });
  };
  try {
    const event = await ContactCommerceEvent.create(value);
    await enqueue(event);
    await enqueueWorkflow(event);
    return { event, duplicate: false };
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await ContactCommerceEvent.findOne({ userId, externalId }).lean();
    const sameEvent = existing && String(existing.contactId) === String(contact._id) && existing.type === type
      && existing.eventName === eventName && existing.status === status && existing.amount === amount
      && existing.currency === currency && (!hasOccurredAt || new Date(existing.occurredAt).getTime() === occurredAt.getTime())
      && isDeepStrictEqual(existing.metadata || {}, metadata);
    if (!sameEvent) throw invalid("externalId is already in use for a different contact event", 409);
    await enqueue(existing);
    await enqueueWorkflow(existing);
    return { event: existing, duplicate: true };
  }
};
