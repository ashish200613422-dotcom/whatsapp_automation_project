import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const workspaceAuditEventSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
  entityType: { type: String, enum: ["conversation", "member", "routing"], required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  action: { type: String, required: true, maxlength: 80 },
  changes: { type: mongoose.Schema.Types.Mixed, default: {} },
  source: { type: String, enum: ["user", "automatic", "system"], default: "user" },
}, { timestamps: { createdAt: true, updatedAt: false } });

workspaceAuditEventSchema.index({ workspaceId: 1, createdAt: -1 });

export default userDB.model("WorkspaceAuditEvent", workspaceAuditEventSchema);
