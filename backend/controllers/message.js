import { sendMessage } from "../services/message.js";

// You will connect this to your existing WhatsAppAccount
// model and AES token decryption service.
import { getBusinessWhatsAppAccount } from "../services/whatsappAccount.js";

export const sendMessageController = async (req, res, next) => {
  try {

    const { conversationId, message } = req.body;

    if (!conversationId || !message?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Conversation ID and message are required",
      });
    }

    const whatsappAccount = await getBusinessWhatsAppAccount(
      req.user.id
    );

    if (!whatsappAccount) {
      return res.status(400).json({
        success: false,
        message: "WhatsApp account is not connected",
      });
    }

    const savedMessage = await sendMessage({
      userId: req.user.id,
      conversationId,
      message: message.trim(),
      whatsappAccount,
    });

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: savedMessage,
    });

  } catch (error) {
    next(error);
  }
};