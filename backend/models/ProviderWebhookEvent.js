import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const providerWebhookEventSchema = new mongoose.Schema({
  provider: { type: String, enum: ["razorpay"], required: true },
  externalEventId: { type: String, required: true, maxlength: 200 },
  processedAt: { type: Date, default: Date.now },
}, { timestamps: true });

providerWebhookEventSchema.index({ provider: 1, externalEventId: 1 }, { unique: true });
export default userDB.model("ProviderWebhookEvent", providerWebhookEventSchema);
