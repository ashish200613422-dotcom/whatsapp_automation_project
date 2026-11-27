import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const integrationEndpointSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  url: { type: String, required: true, maxlength: 2048 },
  signingSecretEncrypted: { type: String, required: true, select: false },
  events: { type: [String], enum: ["contact.order", "contact.payment", "campaign.conversion", "commerce.cart_abandoned"], default: [] },
  active: { type: Boolean, default: true },
  timeoutSeconds: { type: Number, min: 1, max: 120, default: 15 },
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.signingSecretEncrypted; ret.signingSecretConfigured = true; return ret; } } });

integrationEndpointSchema.index({ userId: 1, name: 1 }, { unique: true });
export default userDB.model("IntegrationEndpoint", integrationEndpointSchema);
