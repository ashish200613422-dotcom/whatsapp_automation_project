import mongoose from "mongoose";
import Notification from "../models/notification.js";
import User from "../models/user.js";
import { emitToMember } from "../utils/socketEmitter.js";
import { emailNotificationsConfigured, sendNotificationEmail } from "./email.js";
import config from "../core/config.js";

export const createMemberNotification = async ({ workspaceId, recipientId, type, title, body = "", conversationId = null, dedupeKey }) => {
  const preferencePath = type === "inbound_message" ? "notificationPreferences.inAppMessages" : "notificationPreferences.inAppAssignments";
  const emailPreferencePath = type === "inbound_message" ? "notificationPreferences.emailMessages" : "notificationPreferences.emailAssignments";
  const recipient = await User.findOne({ _id: recipientId, workspaceId, memberStatus: "active" }).select(`name email ${preferencePath} ${emailPreferencePath}`).lean();
  if (!recipient) return null;
  const inAppEnabled = recipient.notificationPreferences?.[type === "inbound_message" ? "inAppMessages" : "inAppAssignments"] !== false;
  const emailEnabled = recipient.notificationPreferences?.[type === "inbound_message" ? "emailMessages" : "emailAssignments"] === true && emailNotificationsConfigured();
  if (!inAppEnabled && !emailEnabled) return null;
  let notification;
  let created = false;
  try {
    notification = await Notification.create({ workspaceId, recipientId, type, title: title.slice(0, 160), body: body.slice(0, 500), conversationId, dedupeKey, inAppVisible: inAppEnabled });
    created = true;
  } catch (error) {
    if (error.code !== 11000) throw error;
    notification = await Notification.findOne({ recipientId, dedupeKey });
  }
  if (created && inAppEnabled && notification.inAppVisible !== false) emitToMember(String(recipientId), "notification_created", { notification });
  if (emailEnabled && !notification.emailSentAt) await deliverNotificationEmail(notification._id);
  return notification;
};

export const deliverNotificationEmail = async (notificationId) => {
  if (!emailNotificationsConfigured()) return false;
  const notification = await Notification.findById(notificationId);
  if (!notification || notification.emailSentAt || notification.emailAttempts >= 8) return false;
  const preference = notification.type === "inbound_message" ? "emailMessages" : "emailAssignments";
  const recipient = await User.findOne({ _id: notification.recipientId, workspaceId: notification.workspaceId, memberStatus: "active", [`notificationPreferences.${preference}`]: true }).select("email").lean();
  if (!recipient?.email) return false;
  const now = new Date();
  const lease = await Notification.findOneAndUpdate(
    { _id: notification._id, emailSentAt: null, emailAttempts: { $lt: 8 }, $and: [
      { $or: [{ emailLeaseUntil: null }, { emailLeaseUntil: { $lt: now } }] },
      { $or: [{ emailRetryAt: null }, { emailRetryAt: { $lte: now } }] },
    ] },
    { $set: { emailLeaseUntil: new Date(now.getTime() + 2 * 60 * 1000) }, $unset: { emailError: 1 } },
    { new: true }
  );
  if (!lease) return false;
  try {
    await sendNotificationEmail({ to: recipient.email, title: notification.title, body: notification.body, inboxUrl: `${config.frontendUrl.replace(/\/$/, "")}/inbox${notification.conversationId ? `?conversation=${encodeURIComponent(notification.conversationId)}` : ""}` });
    await Notification.updateOne({ _id: notification._id, emailLeaseUntil: lease.emailLeaseUntil }, { $set: { emailSentAt: new Date() }, $unset: { emailLeaseUntil: 1, emailRetryAt: 1, emailError: 1 } });
    return true;
  } catch (error) {
    const attempts = notification.emailAttempts + 1;
    const retryDelay = Math.min(60 * 60 * 1000, 60 * 1000 * (2 ** (attempts - 1)));
    await Notification.updateOne({ _id: notification._id, emailLeaseUntil: lease.emailLeaseUntil }, {
      $set: { emailError: String(error?.message || "Email delivery failed").slice(0, 500), emailRetryAt: new Date(Date.now() + retryDelay) },
      $inc: { emailAttempts: 1 }, $unset: { emailLeaseUntil: 1 },
    });
    console.error("Notification email delivery failed", { recipientId: String(notification.recipientId), notificationId: String(notification._id), attempt: attempts });
    return false;
  }
};

export const retryPendingNotificationEmails = async () => {
  if (!emailNotificationsConfigured()) return;
  const now = new Date();
  const pending = await Notification.find({ emailSentAt: null, emailError: { $ne: "" }, emailAttempts: { $lt: 8 }, $or: [{ emailRetryAt: null }, { emailRetryAt: { $lte: now } }] })
    .sort({ emailRetryAt: 1 }).limit(50).select("_id").lean();
  for (const notification of pending) await deliverNotificationEmail(notification._id);
};

export const notifyInboundConversation = async ({ workspaceId, conversation, message }) => {
  const recipients = conversation.assignedTo
    ? [conversation.assignedTo]
    : await User.find({ workspaceId, memberStatus: "active", workspaceRole: { $in: ["owner", "admin"] } }).distinct("_id");
  const snippet = message.text || `New ${message.messageType || "message"}`;
  await Promise.all(recipients.map((recipientId) => createMemberNotification({
    workspaceId, recipientId, type: "inbound_message", title: `New message from ${conversation.customerName || conversation.customerPhone}`,
    body: snippet, conversationId: conversation._id, dedupeKey: `message:${message._id}`,
  })));
};

export const notifyConversationAssignment = async ({ workspaceId, conversation, recipientId }) => {
  if (!recipientId) return null;
  return createMemberNotification({ workspaceId, recipientId, type: "conversation_assigned", title: "Conversation assigned to you", body: `Conversation with ${conversation.customerName || conversation.customerPhone}`, conversationId: conversation._id, dedupeKey: `assignment:${conversation._id}:${conversation.updatedAt?.getTime() || Date.now()}` });
};

export const listMemberNotifications = async ({ workspaceId, recipientId, page = 1, limit = 25 }) => {
  const filter = { workspaceId, recipientId, inAppVisible: { $ne: false } };
  const [notifications, total, unread] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, readAt: null }),
  ]);
  return { notifications, unread, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const markMemberNotificationsRead = async ({ workspaceId, recipientId, notificationId }) => {
  const filter = { workspaceId, recipientId, readAt: null };
  if (notificationId === "all") {
    await Notification.updateMany(filter, { $set: { readAt: new Date() } });
    return true;
  }
  if (!mongoose.isValidObjectId(notificationId)) throw Object.assign(new Error("Notification not found"), { statusCode: 404 });
  const result = await Notification.updateOne({ ...filter, _id: notificationId }, { $set: { readAt: new Date() } });
  if (!result.matchedCount) {
    const exists = await Notification.exists({ _id: notificationId, workspaceId, recipientId });
    if (!exists) throw Object.assign(new Error("Notification not found"), { statusCode: 404 });
  }
  return true;
};

export const updateNotificationPreferences = async ({ memberId, workspaceId, preferences }) => {
  const allowed = ["inAppMessages", "inAppAssignments", "emailMessages", "emailAssignments"];
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences) || !Object.keys(preferences).length || Object.keys(preferences).some((key) => !allowed.includes(key) || typeof preferences[key] !== "boolean")) {
    throw Object.assign(new Error("Provide valid boolean notification preferences"), { statusCode: 400 });
  }
  if (!emailNotificationsConfigured() && Object.entries(preferences).some(([key, value]) => key.startsWith("email") && value)) {
    throw Object.assign(new Error("Email notifications require SMTP to be configured by the workspace administrator"), { statusCode: 503 });
  }
  const update = Object.fromEntries(Object.entries(preferences).map(([key, value]) => [`notificationPreferences.${key}`, value]));
  const member = await User.findOneAndUpdate({ _id: memberId, workspaceId, memberStatus: "active" }, { $set: update }, { new: true }).select("notificationPreferences").lean();
  if (!member) throw Object.assign(new Error("Workspace member not found"), { statusCode: 404 });
  return member.notificationPreferences;
};
