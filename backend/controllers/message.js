import { addInternalNote, getMessageMedia, sendMediaMessage, sendMessage } from "../services/message.js";

export const addInternalNoteController = async (req, res, next) => {
  try {
    const body = typeof req.body.body === "string" ? req.body.body.trim() : "";
    if (!req.body.conversationId || !body) return res.status(400).json({ success: false, message: "Conversation ID and note are required" });
    if (body.length > 5000) return res.status(400).json({ success: false, message: "Notes must be 5,000 characters or fewer" });
    const note = await addInternalNote({ userId: req.user.id, conversationId: req.body.conversationId, memberId: req.user.memberId, authorName: req.user.name, body });
    return res.status(201).json({ success: true, data: note });
  } catch (error) { next(error); }
};

export const sendMessageController = async (req, res, next) => {
  try {

    const { conversationId } = req.body;
    const message = typeof req.body.message === "string" ? req.body.message.trim() : "";

    if (!conversationId || !message) {
      return res.status(400).json({
        success: false,
        message: "Conversation ID and message are required",
      });
    }
    if (message.length > 4096) return res.status(400).json({ success: false, message: "Messages must be 4,096 characters or fewer" });

    const savedMessage = await sendMessage({
      userId: req.user.id,
      conversationId,
      message,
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

export const sendMediaMessageController = async (req, res, next) => {
  try {
    const conversationId = req.body.conversationId;
    if (!conversationId || !req.file) return res.status(400).json({ success: false, message: "Conversation ID and media file are required" });
    const savedMessage = await sendMediaMessage({ userId: req.user.id, conversationId, file: req.file, caption: req.body.caption });
    return res.status(201).json({ success: true, data: savedMessage });
  } catch (error) { return next(error); }
};

export const getMessageMediaController = async (req, res, next) => {
  try {
    const media = await getMessageMedia({ userId: req.user.id, messageId: req.params.messageId });
    const filename = encodeURIComponent(media.filename.replace(/[\r\n]/g, "").slice(0, 180));
    const disposition = media.mimeType.startsWith("image/") || media.mimeType.startsWith("video/") || media.mimeType.startsWith("audio/") ? "inline" : "attachment";
    res.set({ "Content-Type": media.mimeType, "Content-Length": String(media.buffer.length), "Content-Disposition": `${disposition}; filename*=UTF-8''${filename}`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" });
    return res.status(200).send(media.buffer);
  } catch (error) { return next(error); }
};
