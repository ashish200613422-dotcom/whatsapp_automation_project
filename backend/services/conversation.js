import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";

export const getConversations = async (userId) => {

  return await Conversation.find({ userId })
    .sort({ lastMessageAt: -1 })
    .lean();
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
    throw new Error("Conversation not found");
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
    throw new Error("Conversation not found");
  }

  return conversation;
};