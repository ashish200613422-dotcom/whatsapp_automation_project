import Conversation from "../models/conversation.js";
import Message from "../models/message.js";
import { emitToUser } from "../utils/socketEmitter.js";
import Contact from "../models/contacts.js";
import { ContactAttribute } from "../models/contactMetadata.js";
import User from "../models/user.js";
import { recordWorkspaceAuditEvent } from "./workspaceAudit.js";
import { notifyConversationAssignment } from "./notifications.js";

export const getConversations = async (userId, filters = {}, memberId = userId) => {
  const query = { userId, archived: filters.archived === "true" ? true : { $ne: true } };
  if (["open", "closed"].includes(filters.status)) query.status = filters.status;
  if (filters.assignment === "unassigned") query.assignedTo = null;
  if (filters.assignment === "assigned") query.assignedTo = { $ne: null };
  if (filters.assignment === "mine") query.assignedTo = memberId;
  if (filters.assigneeId) {
    if (!await User.exists({ _id: filters.assigneeId, workspaceId: userId, memberStatus: "active" })) throw Object.assign(new Error("Choose an active member of this workspace"), { statusCode: 400 });
    query.assignedTo = filters.assigneeId;
  }
  if (typeof filters.search === "string" && filters.search.trim()) {
    const escaped = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [{ customerName: { $regex: escaped, $options: "i" } }, { customerPhone: { $regex: escaped } }];
  }
  if (filters.dateFrom || filters.dateTo) {
    const from = filters.dateFrom ? new Date(filters.dateFrom) : null;
    const to = filters.dateTo ? new Date(filters.dateTo) : null;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime()))) throw Object.assign(new Error("dateFrom and dateTo must be valid dates"), { statusCode: 400 });
    query.lastMessageAt = {};
    if (from) query.lastMessageAt.$gte = from;
    if (to) query.lastMessageAt.$lte = to;
  }
  if (filters.tag || filters.attributeKey) {
    const contactFilter = { userId };
    if (filters.tag) contactFilter.tags = String(filters.tag).trim();
    if (filters.attributeKey) {
      const definition = await ContactAttribute.findOne({ userId, key: String(filters.attributeKey).trim() }).lean();
      if (!definition || typeof filters.attributeValue !== "string") throw Object.assign(new Error("Choose a valid contact attribute and value"), { statusCode: 400 });
      let value = filters.attributeValue;
      if (definition.type === "number") { value = Number(value); if (!Number.isFinite(value)) throw Object.assign(new Error("Attribute filter must be a valid number"), { statusCode: 400 }); }
      if (definition.type === "boolean") { if (!["true", "false"].includes(value)) throw Object.assign(new Error("Attribute filter must be true or false"), { statusCode: 400 }); value = value === "true"; }
      if (definition.type === "date") { value = new Date(value); if (Number.isNaN(value.getTime())) throw Object.assign(new Error("Attribute filter must be a valid date"), { statusCode: 400 }); }
      contactFilter[`attributes.${definition.key}`] = value;
    }
    query.contactId = { $in: await Contact.find(contactFilter).distinct("_id") };
  }
  return await Conversation.find(query)
    .sort({ lastMessageAt: -1 })
    .lean();
};

export const getConversationHistory = async (userId, { page = 1, limit = 25, search = "", status = "", archived = false } = {}) => {
  const query = { userId, archived: archived ? true : { $ne: true } };
  if (["open", "closed"].includes(status)) query.status = status;
  if (typeof search === "string" && search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = [{ customerName: { $regex: escaped, $options: "i" } }, { customerPhone: { $regex: escaped } }];
  }
  const [items, total] = await Promise.all([
    Conversation.find(query).sort({ lastMessageAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Conversation.countDocuments(query),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const assignConversation = async ({ userId, conversationId, assignedTo, actorId }) => {
  if (assignedTo && !await User.exists({ _id: assignedTo, workspaceId: userId, memberStatus: "active" })) throw Object.assign(new Error("Choose an active member of this workspace"), { statusCode: 400 });
  const prior = await Conversation.findOne({ _id: conversationId, userId }).select("assignedTo").lean();
  if (!prior) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  const previousAssignee = prior.assignedTo ? String(prior.assignedTo) : null;
  const nextAssignee = assignedTo ? String(assignedTo) : null;
  if (previousAssignee === nextAssignee) return Conversation.findById(conversationId);
  const conversation = await Conversation.findOneAndUpdate(
    { _id: conversationId, userId },
    { $set: { assignedTo: assignedTo || null } },
    { new: true, runValidators: true }
  );
  if (!conversation) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  await recordWorkspaceAuditEvent({ workspaceId: userId, actorId, entityType: "conversation", entityId: conversation._id, action: "conversation.assignment_changed", changes: { from: previousAssignee, to: nextAssignee } });
  if (nextAssignee) await notifyConversationAssignment({ workspaceId: userId, conversation, recipientId: nextAssignee });
  emitToUser(userId, "conversation_updated", { conversation });
  return conversation;
};

export const updateConversationPriority = async ({ userId, conversationId, priority, actorId }) => {
  if (!["low", "normal", "high"].includes(priority)) throw Object.assign(new Error("priority must be low, normal, or high"), { statusCode: 400 });
  const conversation = await Conversation.findOneAndUpdate({ _id: conversationId, userId }, { $set: { priority } }, { new: true, runValidators: true });
  if (!conversation) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  await recordWorkspaceAuditEvent({ workspaceId: userId, actorId, entityType: "conversation", entityId: conversation._id, action: "conversation.priority_changed", changes: { to: priority } });
  emitToUser(userId, "conversation_updated", { conversation });
  return conversation;
};

export const updateConversationStatus = async ({ userId, conversationId, status, actorId }) => {
  if (!["open", "closed"].includes(status)) {
    const error = new Error("status must be open or closed");
    error.statusCode = 400;
    throw error;
  }
  const conversation = await Conversation.findOneAndUpdate({ _id: conversationId, userId }, { $set: { status } }, { new: true, runValidators: true });
  if (!conversation) {
    const error = new Error("Conversation not found");
    error.statusCode = 404;
    throw error;
  }
  await recordWorkspaceAuditEvent({ workspaceId: userId, actorId, entityType: "conversation", entityId: conversation._id, action: "conversation.status_changed", changes: { to: status } });
  emitToUser(userId, "conversation_updated", { conversation });
  return conversation;
};

export const archiveConversation = async ({ userId, conversationId, archived = true, actorId }) => {
  const conversation = await Conversation.findOneAndUpdate({ _id: conversationId, userId }, { $set: { archived } }, { new: true });
  if (!conversation) {
    const error = new Error("Conversation not found");
    error.statusCode = 404;
    throw error;
  }
  await recordWorkspaceAuditEvent({ workspaceId: userId, actorId, entityType: "conversation", entityId: conversation._id, action: archived ? "conversation.archived" : "conversation.restored" });
  emitToUser(userId, "conversation_updated", { conversation });
  return conversation;
};

export const getConversationMessages = async ({
  userId,
  conversationId,
  page = 1,
  limit = 30,
}) => {

  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId,
  });

  if (!conversation) {
    const error = new Error("Conversation not found");
    error.statusCode = 404;
    throw error;
  }

  const messages = await Message.find({
    conversationId,
    userId,
  })
    .sort({ timestamp: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  return {
    conversation,
    messages: messages.reverse(),
  };
};

export const markConversationAsRead = async ({
  userId,
  conversationId,
}) => {

  const conversation = await Conversation.findOneAndUpdate(
    {
      _id: conversationId,
      userId,
    },
    {
      unreadCount: 0,
    },
    {
      new: true,
    }
  );

  if (!conversation) {
    const error = new Error("Conversation not found");
    error.statusCode = 404;
    throw error;
  }

  return conversation;
};
