import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },

    contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", default: null, index: true },

    wabaId: {
      type: String,
      required: true,
    },

    phoneNumberId: {
      type: String,
      required: true,
    },

    customerPhone: {
      type: String,
      required: true,
    },

    customerName: {
      type: String,
      default: "Unknown Customer",
    },

    lastMessage: {
      type: String,
      default: "",
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },

    customerLastMessageAt: {
      type: Date,
      default: null,
    },

    unreadCount: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
    },

    archived: { type: Boolean, default: false, index: true },

    priority: { type: String, enum: ["low", "normal", "high"], default: "normal" },

    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

conversationSchema.index(
  { userId: 1, customerPhone: 1, phoneNumberId: 1 },
  { unique: true }
);

const Conversation = userDB.model(
  "Conversation",
  conversationSchema
);

export default Conversation;
