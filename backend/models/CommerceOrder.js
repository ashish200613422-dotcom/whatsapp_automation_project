import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const orderLineSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: "CommerceProduct", default: null },
  title: { type: String, trim: true, maxlength: 300, default: "" },
  sku: { type: String, trim: true, maxlength: 120, default: "" },
  quantity: { type: Number, min: 1, required: true },
  unitPrice: { type: Number, min: 0, default: null },
}, { _id: false });

const commerceOrderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  storeId: { type: mongoose.Schema.Types.ObjectId, required: true },
  contactId: { type: mongoose.Schema.Types.ObjectId, ref: "Contact", required: true },
  source: { type: String, enum: ["shopify"], required: true },
  externalOrderId: { type: String, required: true, maxlength: 100 },
  orderNumber: { type: String, maxlength: 80, default: "" },
  status: { type: String, maxlength: 40, default: "created" },
  financialStatus: { type: String, maxlength: 40, default: "" },
  fulfillmentStatus: { type: String, maxlength: 40, default: "" },
  total: { type: Number, min: 0, default: null },
  currency: { type: String, match: /^[A-Z]{3}$/, default: null },
  occurredAt: { type: Date, required: true },
  items: { type: [orderLineSchema], default: [] },
}, { timestamps: true });

commerceOrderSchema.index({ userId: 1, storeId: 1, externalOrderId: 1 }, { unique: true });
commerceOrderSchema.index({ userId: 1, contactId: 1, occurredAt: -1 });
export default userDB.model("CommerceOrder", commerceOrderSchema);
