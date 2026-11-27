import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const integrationDeliverySchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  endpointId: { type: mongoose.Schema.Types.ObjectId, ref: "IntegrationEndpoint", required: true },
  eventType: { type: String, required: true },
  eventId: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  status: { type: String, enum: ["pending", "running", "delivered", "failed", "unknown"], default: "pending" },
  attempts: { type: Number, default: 0 },
  nextRunAt: { type: Date, default: null },
  leaseUntil: { type: Date, default: null },
  httpStatus: { type: Number, default: null },
  error: { type: String, default: null },
}, { timestamps: true });

integrationDeliverySchema.index({ endpointId: 1, eventId: 1 }, { unique: true });
integrationDeliverySchema.index({ status: 1, nextRunAt: 1, leaseUntil: 1, createdAt: 1 });
export default userDB.model("IntegrationDelivery", integrationDeliverySchema);
