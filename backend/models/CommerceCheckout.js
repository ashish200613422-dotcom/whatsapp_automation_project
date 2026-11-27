import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const commerceCheckoutSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  storeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", required: true },
  source: { type: String, enum: ["shopify"], required: true },
  externalCheckoutId: { type: String, required: true, maxlength: 100 },
  checkoutTokenHash: { type: String, default: "" },
  status: { type: String, enum: ["active", "abandoned", "recovered", "cancelled"], default: "active" },
  total: { type: Number, min: 0, default: null },
  currency: { type: String, match: /^[A-Z]{3}$/, default: null },
  checkoutUrl: { type: String, maxlength: 2048, default: "" },
  items: { type: [mongoose.Schema.Types.Mixed], default: [] },
  abandonAt: { type: Date, default: null },
  abandonedAt: { type: Date, default: null },
}, { timestamps: true });

commerceCheckoutSchema.index({ userId: 1, storeId: 1, externalCheckoutId: 1 }, { unique: true });
commerceCheckoutSchema.index({ status: 1, abandonAt: 1 });
commerceCheckoutSchema.index({ userId: 1, contactId: 1, createdAt: -1 });
export default userDB.model("CommerceCheckout", commerceCheckoutSchema);
