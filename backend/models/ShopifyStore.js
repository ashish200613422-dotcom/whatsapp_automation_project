import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const shopifyStoreSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  shopDomain: { type: String, required: true, trim: true, lowercase: true, maxlength: 255 },
  webhookSecretEncrypted: { type: String, required: true, select: false },
  phoneNumberId: { type: String, default: null },
  active: { type: Boolean, default: true },
  connectedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.webhookSecretEncrypted; return ret; } } });

shopifyStoreSchema.index({ userId: 1, shopDomain: 1 }, { unique: true });
shopifyStoreSchema.index({ shopDomain: 1, active: 1 });
export default userDB.model("ShopifyStore", shopifyStoreSchema);
