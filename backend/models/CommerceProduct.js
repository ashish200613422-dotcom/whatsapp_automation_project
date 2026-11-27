import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const commerceProductSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  storeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  source: { type: String, enum: ["shopify"], required: true },
  externalProductId: { type: String, required: true, maxlength: 120 },
  title: { type: String, trim: true, maxlength: 300, default: "" },
  sku: { type: String, trim: true, maxlength: 120, default: "" },
  updatedFromStoreAt: { type: Date, default: null },
}, { timestamps: true });

commerceProductSchema.index({ userId: 1, storeId: 1, externalProductId: 1 }, { unique: true });
export default userDB.model("CommerceProduct", commerceProductSchema);
