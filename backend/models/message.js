import mongoose from "mongoose";
import { userDB } from "../core/database.js";


const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      index: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    whatsappMessageId: {
      type: String,
      unique: true,
      sparse: true,
    },

    sender: {
      type: String,
      enum: ["customer", "business"],
      required: true,
    },

    messageType: {
      type: String,
      enum: ["text", "image", "video", "audio", "document", "location", "template"],
      default: "text",
    },

    text: {
      type: String,
      default: "",
    },

    media: {
      id: String,
      mimeType: String,
      url: String,
      filename: String,
    },

    status: {
      type: String,
      enum: [
        "received",
        "sent",
        "delivered",
        "read",
        "failed",
      ],
      default: "sent",
    },

    timestamp: {
      type: Date,
      default: Date.now,
    },

    error: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

messageSchema.index({ conversationId: 1, timestamp: -1 });

const Message = userDB.model("Message", messageSchema);

export default Message;