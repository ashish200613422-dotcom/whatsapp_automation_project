import Campaign from "../models/Campaign.js";
import CampaignEvent from "../models/CampaignEvent.js";
import mongoose from "mongoose";
import { processWorkflowEvent } from "./workflowEngine.js";
import { enqueueIntegrationEvent } from "./integrations.js";

export const recordCampaignConversion = async (userId, campaignId, payload = {}) => {
  if (!mongoose.isValidObjectId(campaignId)) throw Object.assign(new Error("Campaign not found"), { statusCode: 404 });
  const campaign = await Campaign.findOne({ _id: campaignId, userId }).select("_id status phoneNumberId recipients.phone recipients.status").lean();
  if (!campaign) throw Object.assign(new Error("Campaign not found"), { statusCode: 404 });
  if (["draft", "scheduled", "cancelled"].includes(campaign.status)) throw Object.assign(new Error("Conversions can only be recorded for a campaign that has started"), { statusCode: 409 });

  const phone = String(payload.phone || "").replace(/\D/g, "");
  const recipient = campaign.recipients.find((item) => item.phone === phone);
  if (!phone || !recipient) {
    throw Object.assign(new Error("Conversion phone must match a recipient in this campaign"), { statusCode: 400 });
  }
  if (!["sent", "delivered", "read", "unknown"].includes(recipient.status)) throw Object.assign(new Error("Conversions can only be attributed to a recipient whose campaign send was attempted"), { statusCode: 409 });
  const externalId = String(payload.eventId || "").trim();
  if (!externalId || externalId.length > 120) throw Object.assign(new Error("Provide a unique eventId up to 120 characters for idempotent conversion recording"), { statusCode: 400 });

  const value = payload.value === undefined || payload.value === null || payload.value === "" ? null : Number(payload.value);
  if (value !== null && (!Number.isFinite(value) || value < 0)) throw Object.assign(new Error("Conversion value must be a finite non-negative number"), { statusCode: 400 });
  const currency = payload.currency ? String(payload.currency).trim().toUpperCase() : null;
  if (currency && !/^[A-Z]{3}$/.test(currency)) throw Object.assign(new Error("Currency must be a three-letter ISO code"), { statusCode: 400 });
  if (value !== null && !currency) throw Object.assign(new Error("Provide a currency when recording a conversion value"), { statusCode: 400 });
  if (value === null && currency) throw Object.assign(new Error("Currency requires a conversion value"), { statusCode: 400 });

  const occurredAt = payload.occurredAt ? new Date(payload.occurredAt) : new Date();
  if (Number.isNaN(occurredAt.getTime())) throw Object.assign(new Error("occurredAt must be a valid date"), { statusCode: 400 });
  const eventName = typeof payload.eventName === "string" ? payload.eventName.trim() : "conversion";
  if (eventName.length > 100) throw Object.assign(new Error("eventName must be 100 characters or fewer"), { statusCode: 400 });
  const event = {
    userId,
    campaignId: campaign._id,
    eventType: "conversion",
    externalId,
    phone,
    eventName: eventName || "conversion",
    value,
    currency,
    occurredAt,
  };
  const enqueueWorkflowEvent = () => processWorkflowEvent({
    userId,
    phoneNumberId: campaign.phoneNumberId,
    customerNumber: phone,
    eventType: "campaign_conversion",
    eventId: externalId,
    messageText: event.eventName,
    eventData: { campaignId: campaign._id, value, currency, occurredAt },
  });
  const enqueueIntegration = () => enqueueIntegrationEvent(userId, "campaign.conversion", externalId, {
    event: "campaign.conversion",
    externalId,
    campaignId: String(campaign._id),
    phone,
    eventName: event.eventName,
    value,
    currency,
    occurredAt,
  });
  try {
    const saved = await CampaignEvent.create(event);
    await enqueueWorkflowEvent();
    await enqueueIntegration();
    return { event: saved, duplicate: false };
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await CampaignEvent.findOne({ userId, externalId }).lean();
    if (!existing || String(existing.campaignId) !== String(campaign._id) || existing.phone !== phone) {
      throw Object.assign(new Error("eventId is already in use for a different event"), { statusCode: 409 });
    }
    await enqueueWorkflowEvent();
    await enqueueIntegration();
    return { event: existing, duplicate: true };
  }
};
