import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const contactCommerceEventSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", required: true },
  phone: { type: String, required: true },
  externalId: { type: String, required: true, trim: true, maxlength: 120 },
  type: { type: String, enum: ["order", "payment"], required: true },
  eventName: { type: String, trim: true, maxlength: 100, default: "" },
  status: { type: String, trim: true, maxlength: 40, default: "recorded" },
  amount: { type: Number, min: 0, default: null },
  currency: { type: String, uppercase: true, match: /^[A-Z]{3}$/, default: null },
  occurredAt: { type: Date, required: true },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

contactCommerceEventSchema.index({ userId: 1, externalId: 1 }, { unique: true });
contactCommerceEventSchema.index({ userId: 1, contactId: 1, occurredAt: -1 });

export default userDB.model("ContactCommerceEvent", contactCommerceEventSchema);
