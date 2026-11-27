import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const notificationSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, required: true },
  type: { type: String, enum: ["inbound_message", "conversation_assigned"], required: true },
  title: { type: String, required: true, maxlength: 160 },
  body: { type: String, default: "", maxlength: 500 },
  conversationId: { type: mongoose.Schema.Types.ObjectId, default: null },
  dedupeKey: { type: String, required: true },
  inAppVisible: { type: Boolean, default: true },
  emailSentAt: { type: Date, default: null },
  emailLeaseUntil: { type: Date, default: null },
  emailRetryAt: { type: Date, default: null },
  emailAttempts: { type: Number, default: 0 },
  emailError: { type: String, default: "", maxlength: 500 },
  readAt: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, dedupeKey: 1 }, { unique: true });

export default userDB.model("Notification", notificationSchema);
