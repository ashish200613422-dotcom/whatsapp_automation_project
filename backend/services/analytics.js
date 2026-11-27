import Contact from "../models/contacts.js";
import Conversation from "../models/conversation.js";
import Message from "../models/message.js";
import Campaign from "../models/Campaign.js";
import WorkflowRun from "../models/workflowRun.js";

export const getDashboardAnalytics = async (workspaceId, range = {}) => {
  const end = range.to ? new Date(range.to) : new Date();
  const start = range.from ? new Date(range.from) : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) throw Object.assign(new Error("Choose a valid date range"), { statusCode: 400 });
  if (end.getTime() - start.getTime() > 366 * 24 * 60 * 60 * 1000) throw Object.assign(new Error("Date ranges can be at most one year"), { statusCode: 400 });

  const [outbound, inbound, activeConversations, contactsAdded, optedInContacts, campaignTotals, workflowTotals, dailyRaw] = await Promise.all([
    Message.countDocuments({ userId: workspaceId, sender: "business", status: { $in: ["sent", "delivered", "read"] }, timestamp: { $gte: start, $lte: end } }),
    Message.countDocuments({ userId: workspaceId, sender: "customer", timestamp: { $gte: start, $lte: end } }),
    Conversation.distinct("customerPhone", { userId: workspaceId, archived: { $ne: true }, lastMessageAt: { $gte: start, $lte: end } }).then((phones) => phones.length),
    Contact.countDocuments({ userId: workspaceId, createdAt: { $gte: start, $lte: end } }),
    Contact.countDocuments({ userId: workspaceId, optedIn: true, optedOut: { $ne: true }, suppressed: { $ne: true } }),
    Campaign.aggregate([
      { $match: { userId: workspaceId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: null, campaigns: { $sum: 1 }, recipients: { $sum: "$stats.total" }, sent: { $sum: "$stats.sent" }, delivered: { $sum: "$stats.delivered" }, read: { $sum: "$stats.read" }, failed: { $sum: "$stats.failed" } } },
    ]),
    WorkflowRun.aggregate([
      { $match: { userId: workspaceId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    Conversation.aggregate([
      { $match: { userId: workspaceId, createdAt: { $gte: start, $lte: end } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const campaign = campaignTotals[0] || { campaigns: 0, recipients: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
  const workflowRuns = Object.fromEntries(workflowTotals.map(({ _id, count }) => [_id, count]));
  const dailyCounts = new Map(dailyRaw.map(({ _id, count }) => [_id, count]));
  const days = Math.min(Math.ceil((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)), 366);
  const dailyConversations = Array.from({ length: days + 1 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return { date: key, count: dailyCounts.get(key) || 0 };
  }).filter((item) => item.date <= end.toISOString().slice(0, 10));

  return {
    range: { from: start.toISOString(), to: end.toISOString() },
    metrics: {
      outboundMessages: outbound,
      inboundMessages: inbound,
      activeConversations,
      contactsAdded,
      optedInContacts,
      campaigns: campaign.campaigns,
      campaignRecipients: campaign.recipients,
      campaignSent: campaign.sent,
      campaignDelivered: campaign.delivered,
      campaignRead: campaign.read,
      campaignFailed: campaign.failed,
      workflowRuns,
    },
    dailyConversations,
  };
};
