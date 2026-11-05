import Message from "../models/Message.js";
import Conversation from "../models/Conversation.js";

import { sendWhatsAppText } from "./whatsappMessage.js";

import { emitToUser } from "../utils/socketEmitter.js";

export const sendMessage = async ({
  userId,
  conversationId,
  message,
  whatsappAccount,
}) => {

  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId,
  });

  if (!conversation) {
    throw new Error("Conversation not found");
  }

  if (conversation.status !== "open") {
    throw new Error("Conversation is closed");
  }

  const metaResponse = await sendWhatsAppText({
    phoneNumberId: whatsappAccount.phoneNumberId,
    accessToken: whatsappAccount.accessToken,
    to: conversation.customerPhone,
    message,
  });

  const whatsappMessageId =
    metaResponse.messages?.[0]?.id;

  const savedMessage = await Message.create({
    conversationId,
    userId,
    whatsappMessageId,
    sender: "business",
    messageType: "text",
    text: message,
    status: "sent",
  });

  conversation.lastMessage = message;
  conversation.lastMessageAt = new Date();

  await conversation.save();

  emitToUser(userId, "new_message", {
    conversationId,
    message: savedMessage,
  });

  emitToUser(userId, "conversation_updated", {
    conversation,
  });

  return savedMessage;
};