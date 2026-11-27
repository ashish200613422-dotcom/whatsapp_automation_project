import Conversation from "../models/conversation.js";
import Message from "../models/message.js";
import Campaign from "../models/Campaign.js";
import WhatsAppAccount from "../models/whatsappAccount.js";
import Contact from "../models/contacts.js";
import { emitToUser } from "../utils/socketEmitter.js";
import { autoAssignConversation } from "./workspaceRouting.js";
import { notifyInboundConversation } from "./notifications.js";
import { calculateCampaignStats } from "../utils/campaignHelpers.js";
import { processWorkflowEvent } from "./workflowEngine.js";
import { recordClickToWhatsAppLead } from "./metaAds.js";

const dateFromTimestamp = (timestamp) => timestamp ? new Date(Number(timestamp) * 1000) : new Date();

const recordCampaignReply = async ({ userId, phoneNumberId, campaignId, inReplyToMessageId, messageId, phone, messageText, occurredAt }) => {
  if (!campaignId || !inReplyToMessageId || !messageId || !phone) return;
  const result = await Campaign.updateOne(
    { _id: campaignId, userId, recipients: { $elemMatch: { phone, messageId: inReplyToMessageId, replyMessageIds: { $ne: messageId } } } },
    { $addToSet: { "recipients.$.replyMessageIds": messageId }, $inc: { "recipients.$.replyCount": 1 }, $min: { "recipients.$.replyAt": occurredAt } }
  );
  if (result.modifiedCount) {
    const campaign = await Campaign.findById(campaignId).select("recipients").lean();
    if (campaign) await Campaign.updateOne({ _id: campaignId, userId }, { $set: { stats: calculateCampaignStats(campaign.recipients) } });
  }
  await processWorkflowEvent({ userId, phoneNumberId, customerNumber: phone, eventType: "campaign_replied", eventId: messageId, messageText, eventData: { campaignId, inReplyToMessageId } });
};

export const processWebhookEvent = async (body) => {
  const acceptedEvents = [];

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== "messages") continue;
      const value = change.value || {};
      const phoneNumberId = value.metadata?.phone_number_id;
      if (!phoneNumberId) continue;
      const account = await WhatsAppAccount.findOne({ phoneNumberId, status: "CONNECTED" }).select("userId wabaId");
      if (!account) continue;

      for (const incoming of value.messages || []) {
        const customerPhone = incoming.from;
        if (!customerPhone || !incoming.id) continue;
        const contact = (value.contacts || []).find((item) => item.wa_id === customerPhone);
        const customerName = typeof contact?.profile?.name === "string"
          ? contact.profile.name.trim()
          : "";
        let savedContact;
        try {
          const contactUpdate = {
            $setOnInsert: {
              userId: account.userId,
              phone: customerPhone,
              source: "whatsapp_inbound",
              optedIn: false,
              optedOut: false,
            },
          };
          if (customerName) contactUpdate.$set = { name: customerName };
          else contactUpdate.$setOnInsert.name = "";
          savedContact = await Contact.findOneAndUpdate(
            { userId: account.userId, phone: customerPhone },
            contactUpdate,
            { new: true, upsert: true, runValidators: true }
          );
        } catch (error) {
          if (error.code !== 11000) throw error;
          savedContact = await Contact.findOne({ userId: account.userId, phone: customerPhone });
        }
        const resolvedCustomerName = customerName || savedContact?.name;
        let conversation = await Conversation.findOne({ phoneNumberId, customerPhone });
        let createdConversation = false;
        if (!conversation) {
          try {
            conversation = await Conversation.create({
              userId: account.userId,
              contactId: savedContact?._id,
              wabaId: account.wabaId,
              phoneNumberId,
              customerPhone,
              customerName: resolvedCustomerName || "Unknown Customer",
              lastMessage: "",
              lastMessageAt: dateFromTimestamp(incoming.timestamp),
              customerLastMessageAt: dateFromTimestamp(incoming.timestamp),
              unreadCount: 0,
            });
            createdConversation = true;
          } catch (error) {
            if (error.code !== 11000) throw error;
            conversation = await Conversation.findOne({ phoneNumberId, customerPhone });
          }
        }

        if (createdConversation) conversation = await autoAssignConversation(conversation);

        if (savedContact?._id && !conversation.contactId) conversation.contactId = savedContact._id;
        if (resolvedCustomerName && conversation.customerName !== resolvedCustomerName) {
          conversation.customerName = resolvedCustomerName;
          await conversation.save();
        }
        const existingMessage = await Message.findOne({ whatsappMessageId: incoming.id });
        if (existingMessage) {
          const quotedMessageId = incoming.context?.id || existingMessage.inReplyToMessageId;
          if (quotedMessageId) {
            const matchingCampaign = existingMessage.campaignId
              ? await Campaign.findOne({ _id: existingMessage.campaignId, userId: account.userId }).select("_id").lean()
              : await Campaign.findOne({ userId: account.userId, phoneNumberId, recipients: { $elemMatch: { messageId: quotedMessageId, phone: customerPhone } } }).select("_id").lean();
            await recordCampaignReply({ userId: account.userId, phoneNumberId, campaignId: matchingCampaign?._id, inReplyToMessageId: quotedMessageId, messageId: incoming.id, phone: customerPhone, messageText: existingMessage.text, occurredAt: existingMessage.timestamp });
          }
          await notifyInboundConversation({ workspaceId: conversation.userId, conversation, message: existingMessage });
          if (!existingMessage.workflowEnqueuedAt && incoming.type === "text" && incoming.text?.body?.trim()) {
            acceptedEvents.push({ kind: "workflow", userId: account.userId, phoneNumberId, customerPhone, messageId: incoming.id, text: incoming.text.body.trim() });
          }
          continue;
        }

        const text = incoming.type === "text" ? (incoming.text?.body || "") : (incoming[incoming.type]?.caption || "");
        const inReplyToMessageId = incoming.context?.id || null;
        const repliedCampaign = inReplyToMessageId ? await Campaign.findOne({
          userId: account.userId,
          phoneNumberId,
          recipients: { $elemMatch: { messageId: inReplyToMessageId, phone: customerPhone } },
        }).select("_id").lean() : null;
        let saved;
        try {
          saved = await Message.create({
          conversationId: conversation._id,
          userId: conversation.userId,
          whatsappMessageId: incoming.id,
          sender: "customer",
          inReplyToMessageId,
          campaignId: repliedCampaign?._id || null,
          messageType: ["text", "image", "video", "audio", "document", "location"].includes(incoming.type) ? incoming.type : "text",
          text,
          media: incoming[incoming.type]?.id ? { id: incoming[incoming.type].id, mimeType: incoming[incoming.type].mime_type, filename: incoming[incoming.type].filename } : undefined,
          status: "received",
          timestamp: dateFromTimestamp(incoming.timestamp),
          });
        } catch (error) {
          if (error.code === 11000 && await Message.exists({ whatsappMessageId: incoming.id })) continue;
          throw error;
        }
        await recordClickToWhatsAppLead({ userId: account.userId, contactId: savedContact?._id, message: incoming });
        if (repliedCampaign) {
          await recordCampaignReply({ userId: account.userId, phoneNumberId, campaignId: repliedCampaign._id, inReplyToMessageId, messageId: incoming.id, phone: customerPhone, messageText: saved.text, occurredAt: saved.timestamp });
        }
        if (saved.timestamp >= conversation.lastMessageAt) {
          conversation.lastMessage = text || `[${incoming.type || "message"}]`;
          conversation.lastMessageAt = saved.timestamp;
        }
        if (!conversation.customerLastMessageAt || saved.timestamp > conversation.customerLastMessageAt) {
          conversation.customerLastMessageAt = saved.timestamp;
        }
        conversation.unreadCount += 1;
        await conversation.save();
        emitToUser(conversation.userId, "new_message", { conversationId: conversation._id, message: saved });
        emitToUser(conversation.userId, "conversation_updated", { conversation });
        await notifyInboundConversation({ workspaceId: conversation.userId, conversation, message: saved });
        acceptedEvents.push({ kind: "message", conversation, message: saved, text });
        if (text) acceptedEvents.push({ kind: "workflow", userId: conversation.userId, phoneNumberId, customerPhone, messageId: incoming.id, text });
      }

      for (const statusEvent of value.statuses || []) {
        const statusMap = { sent: "sent", delivered: "delivered", read: "read", failed: "failed" };
        const status = statusMap[statusEvent.status];
        if (!status || !statusEvent.id) continue;
        const priorMessage = await Message.findOne({ whatsappMessageId: statusEvent.id });
        const rank = { pending: 0, sending: 0, unknown: 0, sent: 1, delivered: 2, read: 3, failed: 4, received: 0 };
        let message = priorMessage;
        if (priorMessage && rank[status] >= rank[priorMessage.status]) {
          message = await Message.findOneAndUpdate(
            { _id: priorMessage._id, status: priorMessage.status },
            { $set: { status, error: status === "failed" ? JSON.stringify(statusEvent.errors || []) : null } },
            { new: true }
          ) || await Message.findById(priorMessage._id);
        }
        const requestKey = statusEvent.biz_opaque_callback_data;
        let campaign = await Campaign.findOne({ "recipients.messageId": statusEvent.id });
        if (!campaign && requestKey) campaign = await Campaign.findOne({ "recipients.requestKey": requestKey });
        let campaignRecipient;
        if (campaign) {
          const recipientIndex = campaign.recipients.findIndex((item) => item.messageId === statusEvent.id || (requestKey && item.requestKey === requestKey));
          campaignRecipient = campaign.recipients[recipientIndex];
          if (campaignRecipient) {
            const update = { [`recipients.${recipientIndex}.messageId`]: statusEvent.id };
            if (rank[status] >= rank[campaignRecipient.status]) update[`recipients.${recipientIndex}.status`] = status;
            if (status === "delivered") update[`recipients.${recipientIndex}.deliveredAt`] = dateFromTimestamp(statusEvent.timestamp);
            if (status === "read") update[`recipients.${recipientIndex}.readAt`] = dateFromTimestamp(statusEvent.timestamp);
            if (status === "failed") update[`recipients.${recipientIndex}.error`] = JSON.stringify(statusEvent.errors || []);
            await Campaign.updateOne(
              { _id: campaign._id, [`recipients.${recipientIndex}.status`]: campaignRecipient.status },
              { $set: update }
            );
            campaign = await Campaign.findById(campaign._id);
            if (campaign) await Campaign.updateOne({ _id: campaign._id }, { $set: { stats: calculateCampaignStats(campaign.recipients) } });
          }
        }
        if (!message && campaign) {
          message = { whatsappMessageId: statusEvent.id, status, userId: campaign.userId, conversationId: null, recipient: campaignRecipient };
        }
        if (!message) continue;
        emitToUser(message.userId, "message_status_updated", { message, campaignId: campaign?._id });
        acceptedEvents.push({ kind: "status", message });
      }
    }
  }
  return acceptedEvents;
};
