import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const workspaceSettingsSchema = new mongoose.Schema({
  workspaceId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  routingMode: { type: String, enum: ["manual", "available_round_robin", "available_least_open"], default: "manual" },
  maxOpenConversations: { type: Number, min: 0, max: 10000, default: 0 },
  assignmentLockToken: { type: String, default: null, select: false },
  assignmentLockUntil: { type: Date, default: null, select: false },
  routingCursor: { type: Number, default: 0 },
  routingGroupId: { type: mongoose.Schema.Types.ObjectId, default: null },
  groups: [{ name: { type: String, required: true, trim: true, maxlength: 80 }, memberIds: [{ type: mongoose.Schema.Types.ObjectId }] }],
  workingHours: {
    enabled: { type: Boolean, default: false },
    timeZone: { type: String, default: "UTC" },
    schedule: [{ day: { type: Number, min: 0, max: 6, required: true }, enabled: { type: Boolean, default: false }, start: { type: String, default: "09:00" }, end: { type: String, default: "17:00" } }],
  },
}, { timestamps: true });

export default userDB.model("WorkspaceSettings", workspaceSettingsSchema);
