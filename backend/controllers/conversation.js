import {
  getConversations,
  getConversationMessages,
  markConversationAsRead,
} from "../services/conversation.js";

export const getConversationsController = async (req, res, next) => {
  try {

    const conversations = await getConversations(req.user.id);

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

    const { page = 1, limit = 30 } = req.query;

    const data = await getConversationMessages({
      userId: req.user.id,
      conversationId,
      page: Number(page),
      limit: Number(limit),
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