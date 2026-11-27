import Conversation from "../models/conversation.js";
import Message from "../models/message.js";

const CUSTOMER_SERVICE_WINDOW_MS = 24 * 60 * 60 * 1000;

export const ensureCustomerServiceWindowOpen = async ({ userId, phoneNumberId, customerPhone }) => {
  const conversation = await Conversation.findOne({ userId, phoneNumberId, customerPhone })
    .select("_id customerLastMessageAt")
    .lean();
  if (!conversation) {
    throw Object.assign(new Error("A recent customer message is required before sending a WhatsApp message"), { statusCode: 409 });
  }

  let lastCustomerMessageAt = conversation.customerLastMessageAt;
  if (!lastCustomerMessageAt) {
    const priorMessage = await Message.findOne({ conversationId: conversation._id, userId, sender: "customer" })
      .sort({ timestamp: -1 })
      .select("timestamp")
      .lean();
    lastCustomerMessageAt = priorMessage?.timestamp;
  }

  const elapsed = lastCustomerMessageAt ? Date.now() - new Date(lastCustomerMessageAt).getTime() : Infinity;
  if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= CUSTOMER_SERVICE_WINDOW_MS) {
    throw Object.assign(new Error("The 24-hour customer service window has closed. Send an approved template to continue the conversation."), { statusCode: 409 });
  }
};
