import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";

const campaignEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  campaignId: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", required: true, index: true },
  eventType: { type: String, enum: ["conversion"], required: true },
  externalId: { type: String, required: true, trim: true },
  phone: { type: String, required: true },
  eventName: { type: String, trim: true, maxlength: 100, default: "conversion" },
  value: { type: Number, min: 0, default: null },
  currency: { type: String, uppercase: true, match: /^[A-Z]{3}$/, default: null },
  occurredAt: { type: Date, required: true },
}, { timestamps: true });

campaignEventSchema.index({ userId: 1, externalId: 1 }, { unique: true });
campaignEventSchema.index({ userId: 1, campaignId: 1, eventType: 1, occurredAt: -1 });

export default whatsappDB.model("CampaignEvent", campaignEventSchema);
