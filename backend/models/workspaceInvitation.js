import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const invitationSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  role: { type: String, enum: ["admin", "manager", "agent", "analyst"], required: true },
  tokenHash: { type: String, required: true, unique: true, select: false },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, required: true },
  expiresAt: { type: Date, required: true, index: true },
  acceptedAt: { type: Date, default: null },
}, { timestamps: true });

invitationSchema.index({ workspaceId: 1, email: 1 }, { unique: true });

const WorkspaceInvitation = userDB.model("WorkspaceInvitation", invitationSchema);
export default WorkspaceInvitation;
