import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const razorpayPaymentLinkSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  externalId: { type: String, required: true, maxlength: 120 },
  providerLinkId: { type: String, default: "" },
  shortUrl: { type: String, default: "" },
  amount: { type: Number, min: 0, required: true },
  currency: { type: String, match: /^[A-Z]{3}$/, required: true },
  description: { type: String, maxlength: 200, default: "" },
  status: { type: String, enum: ["creating", "created", "paid", "cancelled", "expired", "failed", "unknown"], default: "creating" },
  paidAt: { type: Date, default: null },
  providerPaymentId: { type: String, default: "" },
}, { timestamps: true });

razorpayPaymentLinkSchema.index({ userId: 1, externalId: 1 }, { unique: true });
razorpayPaymentLinkSchema.index({ providerLinkId: 1 }, { sparse: true });
export default userDB.model("RazorpayPaymentLink", razorpayPaymentLinkSchema);
