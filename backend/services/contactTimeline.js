import mongoose from "mongoose";
import Campaign from "../models/Campaign.js";
import CampaignEvent from "../models/CampaignEvent.js";
import Contact from "../models/contacts.js";
import Conversation from "../models/conversation.js";
import Message from "../models/message.js";
import User from "../models/user.js";
import WorkflowRun from "../models/workflowRun.js";
import WorkspaceAuditEvent from "../models/workspaceAuditEvent.js";
import ContactCommerceEvent from "../models/ContactCommerceEvent.js";
import LeadFormSubmission from "../models/LeadFormSubmission.js";
import CommerceCheckout from "../models/CommerceCheckout.js";
import MetaLeadEvent from "../models/MetaLeadEvent.js";

const asId = (value) => String(value?._id ?? value);

export const getContactTimeline = async (userId, contactId) => {
  const contact = await Contact.findOne({ _id: contactId, userId })
    .select("_id phone createdAt notes consentHistory").lean();
  if (!contact) throw Object.assign(new Error("Contact not found"), { statusCode: 404 });

  const conversations = await Conversation.find({ userId, contactId: contact._id }).select("_id").lean();
  const conversationIds = conversations.map(({ _id }) => _id);
  const [messages, campaigns, campaignEvents, commerceEvents, workflowRuns, conversationAudit, formSubmissions, checkouts, adLeads] = await Promise.all([
    conversationIds.length ? Message.find({ userId, conversationId: { $in: conversationIds } })
      .sort({ timestamp: -1 }).limit(100).select("conversationId sender messageType text status timestamp authorName campaignId inReplyToMessageId").lean() : [],
    Campaign.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(String(userId)), "recipients.phone": contact.phone } },
      { $project: {
        name: 1, status: 1, createdAt: 1,
        recipient: { $arrayElemAt: [{ $filter: { input: "$recipients", as: "recipient", cond: { $eq: ["$$recipient.phone", contact.phone] } } }, 0] },
      } },
      { $sort: { createdAt: -1 } }, { $limit: 100 },
    ]),
    CampaignEvent.find({ userId, phone: contact.phone }).sort({ occurredAt: -1 }).limit(100).lean(),
    ContactCommerceEvent.find({ userId, contactId: contact._id }).sort({ occurredAt: -1 }).limit(100).lean(),
    WorkflowRun.find({ userId, customerNumber: contact.phone })
      .sort({ createdAt: -1 }).limit(100).select("workflowId status messageText createdAt completedAt error").lean(),
    conversationIds.length ? WorkspaceAuditEvent.find({ workspaceId: userId, entityType: "conversation", entityId: { $in: conversationIds } })
      .sort({ createdAt: -1 }).limit(100).lean() : [],
    LeadFormSubmission.find({ userId, contactId: contact._id }).sort({ createdAt: -1 }).limit(100).populate("formId", "name kind").lean(),
    CommerceCheckout.find({ userId, contactId: contact._id }).sort({ updatedAt: -1 }).limit(100).lean(),
    MetaLeadEvent.find({ userId, contactId: contact._id }).sort({ createdAtMeta: -1 }).limit(100).lean(),
  ]);

  const relatedMemberIds = conversationAudit.flatMap((event) => [event.actorId, event.changes?.from, event.changes?.to]).filter(Boolean);
  const relatedMembers = await User.find({ _id: { $in: relatedMemberIds }, workspaceId: userId }).select("_id name").lean();
  const memberNames = new Map(relatedMembers.map((member) => [String(member._id), member.name]));
  const campaignNames = new Map(campaigns.map((campaign) => [String(campaign._id), campaign.name]));

  const events = [
    { id: `contact:${asId(contact)}`, type: "contact_created", occurredAt: contact.createdAt, title: "Contact added" },
    ...(contact.notes || []).map((note) => ({ id: `note:${asId(note)}`, type: "contact_note", occurredAt: note.createdAt, title: "Contact note", detail: note.body, actorId: note.createdBy })),
    ...(contact.consentHistory || []).map((item, index) => ({ id: `consent:${asId(contact)}:${index}`, type: "consent", occurredAt: item.at, title: item.status.replaceAll("_", " "), detail: [item.source, item.note].filter(Boolean).join(" / ") })),
    ...messages.map((message) => ({ id: `message:${asId(message)}`, type: message.sender === "internal" ? "internal_note" : "message", occurredAt: message.timestamp, title: message.sender === "internal" ? `Internal note${message.authorName ? ` by ${message.authorName}` : ""}` : `${message.sender === "customer" ? "Customer" : "Business"} ${message.messageType || "message"}`, detail: message.campaignId ? `Reply to campaign · ${message.text || ""}` : message.text || "", status: message.status })),
    ...conversationAudit.map((event) => {
      const { from, to } = event.changes || {};
      const title = event.action === "conversation.assignment_changed" ? "Assignment changed"
        : event.action === "conversation.status_changed" ? "Conversation status changed"
        : event.action === "conversation.priority_changed" ? "Conversation priority changed"
        : event.action === "conversation.archived" ? "Conversation archived"
        : event.action === "conversation.restored" ? "Conversation restored" : "Conversation updated";
      const detail = event.action === "conversation.assignment_changed"
        ? `${from ? memberNames.get(String(from)) || "Previous assignee" : "Unassigned"} → ${to ? memberNames.get(String(to)) || "New assignee" : "Unassigned"}`
        : event.changes?.to ? String(event.changes.to) : event.source === "automatic" ? "Automatic routing" : "";
      return { id: `audit:${asId(event)}`, type: "conversation_audit", occurredAt: event.createdAt, title, detail };
    }),
    ...campaigns.map((campaign) => {
      const recipient = campaign.recipient || {};
      const occurredAt = recipient.readAt || recipient.deliveredAt || recipient.sentAt || campaign.createdAt;
      return { id: `campaign:${asId(campaign)}`, type: "campaign", occurredAt, title: `Campaign: ${campaign.name}`, detail: `Campaign ${campaign.status}`, status: recipient.status || campaign.status };
    }),
    ...campaignEvents.map((event) => ({ id: `campaign-event:${asId(event)}`, type: "campaign_conversion", occurredAt: event.occurredAt, title: event.eventName || "Campaign conversion", detail: `${campaignNames.get(String(event.campaignId)) || "Campaign"}${event.value === null ? "" : ` · ${event.currency} ${event.value}`}` })),
    ...commerceEvents.map((event) => ({ id: `commerce:${asId(event)}`, type: event.type, occurredAt: event.occurredAt, title: event.eventName || event.type, detail: [event.status, event.amount === null ? "" : `${event.currency} ${event.amount}`, event.externalId].filter(Boolean).join(" · ") })),
    ...formSubmissions.map((submission) => ({ id: `form:${asId(submission)}`, type: "form_submission", occurredAt: submission.createdAt, title: `Form submitted${submission.formId?.name ? `: ${submission.formId.name}` : ""}`, detail: submission.appointmentAt ? `Appointment requested for ${submission.appointmentAt.toISOString()} (${submission.timeZone})` : submission.formId?.kind || "Form response" })),
    ...checkouts.map((checkout) => ({ id: `checkout:${asId(checkout)}`, type: "commerce_checkout", occurredAt: checkout.abandonedAt || checkout.updatedAt || checkout.createdAt, title: `Commerce checkout ${checkout.status}`, detail: [checkout.currency && checkout.total !== null ? `${checkout.currency} ${checkout.total}` : "", `${checkout.items?.length || 0} line items`].filter(Boolean).join(" · ") })),
    ...adLeads.map((lead) => ({ id: `ad-lead:${asId(lead)}`, type: "ad_lead", occurredAt: lead.createdAtMeta, title: lead.pageId === "whatsapp" ? "Click-to-WhatsApp ad referral" : "Meta lead ad", detail: [lead.campaignName, lead.adName, lead.formId && `Form ${lead.formId}`].filter(Boolean).join(" · ") })),
    ...workflowRuns.map((run) => ({ id: `workflow:${asId(run)}`, type: "workflow", occurredAt: run.completedAt || run.createdAt, title: "Workflow run", detail: run.messageText || "", status: run.status, error: run.error || "" })),
  ].filter((event) => event.occurredAt instanceof Date && !Number.isNaN(event.occurredAt.getTime()))
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());

  return { events: events.slice(0, 100), hasMore: events.length > 100 };
};
