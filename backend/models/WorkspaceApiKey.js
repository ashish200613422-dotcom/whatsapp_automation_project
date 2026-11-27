import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const workspaceApiKeySchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  prefix: { type: String, required: true, maxlength: 16 },
  tokenHash: { type: String, required: true, unique: true, select: false },
  scopes: { type: [String], enum: ["events:write"], default: [] },
  expiresAt: { type: Date, default: null },
  lastUsedAt: { type: Date, default: null },
  revokedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, required: true },
}, { timestamps: true });

workspaceApiKeySchema.index({ workspaceId: 1, createdAt: -1 });
export default userDB.model("WorkspaceApiKey", workspaceApiKeySchema);
