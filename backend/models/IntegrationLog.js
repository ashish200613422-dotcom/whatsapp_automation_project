import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const integrationLogSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  endpointId: { type: mongoose.Schema.Types.ObjectId, default: null },
  apiKeyId: { type: mongoose.Schema.Types.ObjectId, default: null },
  direction: { type: String, enum: ["inbound", "outbound", "configuration"], required: true },
  eventType: { type: String, maxlength: 100, default: "" },
  externalId: { type: String, maxlength: 120, default: "" },
  status: { type: String, enum: ["accepted", "pending", "delivered", "failed", "unknown", "created", "revoked"], required: true },
  httpStatus: { type: Number, default: null },
  message: { type: String, maxlength: 500, default: "" },
}, { timestamps: { createdAt: true, updatedAt: false } });

integrationLogSchema.index({ workspaceId: 1, createdAt: -1 });
export default userDB.model("IntegrationLog", integrationLogSchema);
