import {
  getConversations,
  getConversationHistory,
  getConversationMessages,
  markConversationAsRead,
  updateConversationStatus,
  archiveConversation,
  assignConversation,
  updateConversationPriority,
} from "../services/conversation.js";

export const getConversationHistoryController = async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 25);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be between 1 and 100" });
    }
    const data = await getConversationHistory(req.user.id, {
      page, limit, search: req.query.search, status: req.query.status, archived: req.query.archived === "true",
    });
    return res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
};

export const assignmentController = async (req, res, next) => {
  try {
    const assignedTo = req.body.assignedTo !== undefined ? req.body.assignedTo : req.body.assigned === true ? req.user.memberId : null;
    const conversation = await assignConversation({ userId: req.user.id, conversationId: req.params.conversationId, assignedTo, actorId: req.user.memberId });
    return res.status(200).json({ success: true, data: conversation });
  } catch (error) { next(error); }
};

export const priorityController = async (req, res, next) => {
  try {
    const conversation = await updateConversationPriority({ userId: req.user.id, conversationId: req.params.conversationId, priority: req.body.priority, actorId: req.user.memberId });
    return res.status(200).json({ success: true, data: conversation });
  } catch (error) { next(error); }
};

export const updateStatusController = async (req, res, next) => {
  try {
    const conversation = await updateConversationStatus({ userId: req.user.id, conversationId: req.params.conversationId, status: req.body.status, actorId: req.user.memberId });
    return res.status(200).json({ success: true, data: conversation });
  } catch (error) { next(error); }
};

export const archiveController = async (req, res, next) => {
  try {
    const archived = req.body.archived !== false;
    const conversation = await archiveConversation({ userId: req.user.id, conversationId: req.params.conversationId, archived, actorId: req.user.memberId });
    return res.status(200).json({ success: true, data: conversation });
  } catch (error) { next(error); }
};

export const getConversationsController = async (req, res, next) => {
  try {

    const conversations = await getConversations(req.user.id, req.query, req.user.memberId);

    return res.status(200).json({
      success: true,
      data: conversations,
    });

  } catch (error) {
    next(error);
  }
};


export const getMessagesController = async (req, res, next) => {
  try {

    const { conversationId } = req.params;

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 30);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be between 1 and 100" });
    }

    const data = await getConversationMessages({
      userId: req.user.id,
      conversationId,
      page,
      limit,
    });

    return res.status(200).json({
      success: true,
      data,
    });

  } catch (error) {
    next(error);
  }
};


export const markAsReadController = async (req, res, next) => {
  try {

    const conversation = await markConversationAsRead({
      userId: req.user.id,
      conversationId: req.params.conversationId,
    });

    return res.status(200).json({
      success: true,
      message: "Conversation marked as read",
      data: conversation,
    });

  } catch (error) {
    next(error);
  }
};
