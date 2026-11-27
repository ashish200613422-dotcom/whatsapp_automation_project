import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import WorkspaceInvitation from "../models/workspaceInvitation.js";
import config from "../core/config.js";
import { disconnectMemberSockets } from "../utils/socketEmitter.js";
import { recordWorkspaceAuditEvent } from "./workspaceAudit.js";

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const tokenDigest = (token) => createHash("sha256").update(token).digest("hex");
const INVITABLE_ROLES = ["admin", "manager", "agent", "analyst"];

export const listWorkspaceMembers = async (workspaceId) => User.find({ workspaceId })
  .select("_id name username email workspaceRole memberStatus availability createdAt")
  .sort({ workspaceRole: 1, name: 1 }).lean();

export const createWorkspaceInvitation = async ({ workspaceId, invitedBy, actorRole, email, role }) => {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw fail("Enter a valid email address");
  if (!INVITABLE_ROLES.includes(role)) throw fail("Choose a valid workspace role");
  if (actorRole !== "owner" && role === "admin") throw fail("Only the owner can invite an admin", 403);
  if (await User.exists({ email: normalizedEmail, workspaceId, memberStatus: "active" })) throw fail("This person is already a workspace member", 409);
  if (await User.exists({ email: normalizedEmail, workspaceId: { $ne: workspaceId } })) throw fail("This email is already linked to another account", 409);

  const token = randomBytes(32).toString("base64url");
  await WorkspaceInvitation.findOneAndUpdate(
    { workspaceId, email: normalizedEmail },
    { $set: { role, invitedBy, tokenHash: tokenDigest(token), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), acceptedAt: null } },
    { upsert: true, new: true, runValidators: true }
  );
  return { email: normalizedEmail, role, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), inviteUrl: `${config.frontendUrl.replace(/\/$/, "")}/invite/${token}` };
};

export const getWorkspaceInvitation = async (token) => {
  const invitation = await WorkspaceInvitation.findOne({ tokenHash: tokenDigest(String(token || "")), acceptedAt: null, expiresAt: { $gt: new Date() } }).lean();
  if (!invitation) throw fail("Invitation is invalid or expired", 404);
  const workspace = await User.findById(invitation.workspaceId).select("name").lean();
  return { email: invitation.email, role: invitation.role, workspaceName: workspace?.name || "Loopline workspace", expiresAt: invitation.expiresAt };
};

export const acceptWorkspaceInvitation = async ({ token, name, username, password }) => {
  const invitation = await WorkspaceInvitation.findOne({ tokenHash: tokenDigest(String(token || "")), acceptedAt: null, expiresAt: { $gt: new Date() } }).select("+tokenHash");
  if (!invitation) throw fail("Invitation is invalid or expired", 404);
  const cleanName = String(name || "").trim();
  const cleanUsername = String(username || "").trim().toLowerCase();
  if (!cleanName || cleanName.length > 100) throw fail("Enter your name");
  if (!/^[a-z0-9_.-]{3,30}$/.test(cleanUsername)) throw fail("Username must be 3 to 30 letters, numbers, dots, underscores or hyphens");
  if (typeof password !== "string" || password.length < 8 || password.length > 128) throw fail("Password must be between 8 and 128 characters");
  if (await User.exists({ $or: [{ email: invitation.email }, { username: cleanUsername }] })) throw fail("Email or username is already in use", 409);

  const member = new User({
    name: cleanName,
    username: cleanUsername,
    email: invitation.email,
    password: await bcrypt.hash(password, 12),
    workspaceId: invitation.workspaceId,
    workspaceRole: invitation.role,
    memberStatus: "active",
    availability: "available",
  });
  await member.save();
  invitation.acceptedAt = new Date();
  await invitation.save();
  return { id: member._id, name: member.name, username: member.username, email: member.email, role: member.workspaceRole };
};

export const updateWorkspaceMember = async ({ workspaceId, memberId, actorId, actorRole, role, availability }) => {
  const member = await User.findOne({ _id: memberId, workspaceId });
  if (!member) throw fail("Workspace member not found", 404);
  if (member.workspaceRole === "owner" || member._id.toString() === actorId) throw fail("The workspace owner cannot change their own membership", 409);
  if (member.workspaceRole === "admin" && actorRole !== "owner") throw fail("Only the owner can manage an admin member", 403);
  const previous = { workspaceRole: member.workspaceRole, availability: member.availability };
  const update = {};
  if (role !== undefined) {
    if (!INVITABLE_ROLES.includes(role)) throw fail("Choose a valid workspace role");
    if (actorRole !== "owner" && role === "admin") throw fail("Only the owner can grant admin access", 403);
    update.workspaceRole = role;
  }
  if (availability !== undefined) {
    if (!["available", "away", "offline"].includes(availability)) throw fail("Availability must be available, away, or offline");
    update.availability = availability;
  }
  if (!Object.keys(update).length) throw fail("Provide a role or availability change");
  Object.assign(member, update);
  await member.save();
  await recordWorkspaceAuditEvent({
    workspaceId, actorId, entityType: "member", entityId: member._id, action: "team.member_updated",
    changes: Object.fromEntries(Object.entries(update).map(([key, value]) => [key, { from: previous[key], to: value }])),
  });
  return { _id: member._id, name: member.name, username: member.username, email: member.email, role: member.workspaceRole, availability: member.availability };
};

export const revokeWorkspaceMember = async ({ workspaceId, memberId, actorId, actorRole }) => {
  if (String(memberId) === String(actorId)) throw fail("You cannot remove your own workspace membership", 409);
  const existing = await User.findOne({ _id: memberId, workspaceId, workspaceRole: { $ne: "owner" } }).select("workspaceRole");
  if (!existing) throw fail("Workspace member not found", 404);
  if (existing.workspaceRole === "admin" && actorRole !== "owner") throw fail("Only the owner can remove an admin member", 403);
  const member = await User.findOneAndUpdate({ _id: memberId, workspaceId, workspaceRole: { $ne: "owner" } }, { $set: { memberStatus: "revoked" } }, { new: true });
  if (!member) throw fail("Workspace member not found", 404);
  await recordWorkspaceAuditEvent({ workspaceId, actorId, entityType: "member", entityId: member._id, action: "team.member_revoked", changes: { memberStatus: "revoked" } });
  disconnectMemberSockets(member._id.toString());
  return true;
};
