import Message from "../models/message.js";
import Conversation from "../models/conversation.js";
import axios from "axios";
import config from "../core/config.js";

import { sendWhatsAppMedia, sendWhatsAppText, uploadWhatsAppMedia } from "./whatsappMessage.js";
import { getWhatsAppAccessToken } from "./whatsappAccount.js";
import { ensureCustomerServiceWindowOpen } from "./whatsappMessagingPolicy.js";

import { emitToUser } from "../utils/socketEmitter.js";

export const addInternalNote = async ({ userId, conversationId, memberId, authorName, body }) => {
  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  const note = await Message.create({
    conversationId,
    userId,
    sender: "internal",
    messageType: "text",
    text: body.trim(),
    createdBy: memberId,
    authorName,
    status: "sent",
  });
  emitToUser(userId, "new_message", { conversationId, message: note });
  return note;
};

const mediaTypeFor = (mimeType) => {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "document";
};

export const sendMediaMessage = async ({ userId, conversationId, file, caption = "" }) => {
  const conversation = await Conversation.findOne({ _id: conversationId, userId });
  if (!conversation) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  if (conversation.status !== "open") throw Object.assign(new Error("Conversation is closed"), { statusCode: 409 });
  await ensureCustomerServiceWindowOpen({ userId, phoneNumberId: conversation.phoneNumberId, customerPhone: conversation.customerPhone });
  const cleanCaption = String(caption).trim();
  if (cleanCaption.length > 1024) throw Object.assign(new Error("Captions must be 1,024 characters or fewer"), { statusCode: 400 });
  if (file.mimetype.startsWith("image/") && file.size > 5 * 1024 * 1024) throw Object.assign(new Error("Image files must be 5 MB or smaller"), { statusCode: 413 });
  const mediaType = mediaTypeFor(file.mimetype);
  if (mediaType === "audio" && cleanCaption) throw Object.assign(new Error("Audio messages cannot include a caption"), { statusCode: 400 });
  const accessToken = await getWhatsAppAccessToken(userId, conversation.phoneNumberId);
  const mediaId = await uploadWhatsAppMedia({ phoneNumberId: conversation.phoneNumberId, accessToken, file });
  const response = await sendWhatsAppMedia({ phoneNumberId: conversation.phoneNumberId, accessToken, to: conversation.customerPhone, mediaId, mediaType, caption: cleanCaption, filename: file.originalname });
  const savedMessage = await Message.create({
    conversationId, userId, whatsappMessageId: response.messages?.[0]?.id,
    sender: "business", messageType: mediaType, text: cleanCaption,
    media: { id: mediaId, mimeType: file.mimetype, filename: file.originalname }, status: "sent",
  });
  conversation.lastMessage = cleanCaption || `[${mediaType}]`;
  conversation.lastMessageAt = new Date();
  await conversation.save();
  emitToUser(userId, "new_message", { conversationId, message: savedMessage });
  emitToUser(userId, "conversation_updated", { conversation });
  return savedMessage;
};

export const getMessageMedia = async ({ userId, messageId }) => {
  const message = await Message.findOne({ _id: messageId, userId, sender: { $in: ["customer", "business"] }, "media.id": { $exists: true, $ne: "" } }).lean();
  if (!message?.media?.id) throw Object.assign(new Error("Media not found"), { statusCode: 404 });
  const conversation = await Conversation.findOne({ _id: message.conversationId, userId }).select("phoneNumberId").lean();
  if (!conversation) throw Object.assign(new Error("Conversation not found"), { statusCode: 404 });
  const accessToken = await getWhatsAppAccessToken(userId, conversation.phoneNumberId);
  const metadata = await axios.get(`https://graph.facebook.com/${config.META_API_VERSION}/${encodeURIComponent(message.media.id)}`, {
    headers: { Authorization: `Bearer ${accessToken}` }, timeout: 15000,
  });
  const downloadUrl = new URL(metadata.data.url);
  const allowedHost = downloadUrl.protocol === "https:" && ["facebook.com", "fbcdn.net", "fbsbx.com"].some((domain) => downloadUrl.hostname === domain || downloadUrl.hostname.endsWith(`.${domain}`));
  if (!allowedHost) throw Object.assign(new Error("Meta returned an unsupported media URL"), { statusCode: 502 });
  const download = await axios.get(downloadUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` }, responseType: "arraybuffer", timeout: 60000,
    maxContentLength: 16 * 1024 * 1024, maxRedirects: 0,
  });
  return {
    buffer: Buffer.from(download.data),
    mimeType: message.media.mimeType || metadata.data.mime_type || "application/octet-stream",
    filename: message.media.filename || "whatsapp-media",
  };
};

export const sendMessage = async ({
  userId,
  conversationId,
  message,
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

  if (conversation.status !== "open") {
    const error = new Error("Conversation is closed");
    error.statusCode = 409;
    throw error;
  }

  await ensureCustomerServiceWindowOpen({ userId, phoneNumberId: conversation.phoneNumberId, customerPhone: conversation.customerPhone });

  const accessToken = await getWhatsAppAccessToken(userId, conversation.phoneNumberId);

  const metaResponse = await sendWhatsAppText({
    phoneNumberId: conversation.phoneNumberId,
    accessToken,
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
