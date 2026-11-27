import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import User from "../models/user.js";
import WorkspaceSettings from "../models/workspaceSettings.js";
import { recordWorkspaceAuditEvent } from "./workspaceAudit.js";
import { notifyConversationAssignment } from "./notifications.js";
import Conversation from "../models/conversation.js";
import Contact from "../models/contacts.js";

const fail = (message) => Object.assign(new Error(message), { statusCode: 400 });
const DEFAULT_SCHEDULE = Array.from({ length: 7 }, (_, day) => ({ day, enabled: day >= 1 && day <= 5, start: "09:00", end: "17:00" }));

export const getWorkspaceRouting = async (workspaceId) => {
  const settings = await WorkspaceSettings.findOne({ workspaceId }).lean();
  return {
    routingMode: settings?.routingMode || "manual",
    maxOpenConversations: settings?.maxOpenConversations || 0,
    routingGroupId: settings?.routingGroupId ? String(settings.routingGroupId) : "",
    groups: (settings?.groups || []).map((group) => ({ ...group, _id: String(group._id), memberIds: group.memberIds.map(String) })),
    workingHours: settings?.workingHours?.schedule?.length === 7
      ? settings.workingHours
      : { enabled: settings?.workingHours?.enabled || false, timeZone: settings?.workingHours?.timeZone || "UTC", schedule: DEFAULT_SCHEDULE },
  };
};

const validateWorkingHours = (workingHours) => {
  if (!workingHours || typeof workingHours.enabled !== "boolean" || typeof workingHours.timeZone !== "string" || !Array.isArray(workingHours.schedule)) throw fail("Working hours must include enabled, timeZone, and a weekly schedule");
  try { new Intl.DateTimeFormat("en-US", { timeZone: workingHours.timeZone }).format(new Date()); }
  catch { throw fail("Choose a valid IANA time zone"); }
  if (workingHours.schedule.length !== 7) throw fail("Working hours must define all seven days");
  const seen = new Set();
  const schedule = workingHours.schedule.map((day) => {
    if (!day || typeof day !== "object" || Array.isArray(day)) throw fail("Each weekday schedule must be an object");
    if (!Number.isInteger(day.day) || day.day < 0 || day.day > 6 || seen.has(day.day) || typeof day.enabled !== "boolean") throw fail("Each weekday must appear once with an enabled state");
    seen.add(day.day);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(day.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(day.end) || day.start >= day.end) throw fail("Working hour ranges must be valid and end after they start");
    return { day: day.day, enabled: day.enabled, start: day.start, end: day.end };
  });
  return { enabled: workingHours.enabled, timeZone: workingHours.timeZone, schedule: schedule.sort((a, b) => a.day - b.day) };
};

export const updateWorkspaceRouting = async (workspaceId, input, actorId) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw fail("Routing settings must be an object");
  const settings = await WorkspaceSettings.findOne({ workspaceId }) || new WorkspaceSettings({ workspaceId, groups: [], workingHours: { enabled: false, timeZone: "UTC", schedule: DEFAULT_SCHEDULE } });
  const changes = {};
  if (input.routingMode !== undefined) {
    if (!["manual", "available_round_robin", "available_least_open"].includes(input.routingMode)) throw fail("Choose a valid routing mode");
    settings.routingMode = input.routingMode;
    changes.routingMode = input.routingMode;
  }
  if (input.maxOpenConversations !== undefined) {
    const max = Number(input.maxOpenConversations);
    if (!Number.isInteger(max) || max < 0 || max > 10000) throw fail("Maximum open conversations must be between 0 (unlimited) and 10,000");
    settings.maxOpenConversations = max;
    changes.maxOpenConversations = max;
  }
  if (input.groups !== undefined) {
    if (!Array.isArray(input.groups) || input.groups.length > 50) throw fail("Provide up to 50 routing groups");
    const names = new Set();
    const groups = [];
    for (const group of input.groups) {
      if (!group || typeof group !== "object" || Array.isArray(group)) throw fail("Each routing group must be an object");
      const name = String(group.name || "").trim();
      const normalizedName = name.toLowerCase();
      if (!name || name.length > 80 || names.has(normalizedName)) throw fail("Group names must be unique and between 1 and 80 characters");
      names.add(normalizedName);
      if (!Array.isArray(group.memberIds) || group.memberIds.length > 200) throw fail("Each group must contain a valid member list");
      const memberIds = [...new Set(group.memberIds.map(String))];
      if (memberIds.some((memberId) => !mongoose.isValidObjectId(memberId))) throw fail("Group members must be valid workspace member IDs");
      const members = memberIds.length ? await User.find({ _id: { $in: memberIds }, workspaceId, memberStatus: "active", workspaceRole: { $in: ["agent", "manager"] } }).distinct("_id") : [];
      if (members.length !== memberIds.length) throw fail("Routing groups can include only active agents and managers from this workspace");
      const previous = group._id && settings.groups.id(group._id);
      groups.push({ ...(previous ? { _id: previous._id } : {}), name, memberIds: members });
    }
    settings.groups = groups;
    if (settings.routingGroupId && !groups.some((group) => String(group._id) === String(settings.routingGroupId))) settings.routingGroupId = null;
    changes.groups = groups.map(({ _id, name, memberIds }) => ({ _id, name, memberIds }));
  }
  if (input.routingGroupId !== undefined) {
    const group = settings.groups.id(input.routingGroupId);
    if (input.routingGroupId && !group) throw fail("Choose a routing group defined in this workspace");
    settings.routingGroupId = input.routingGroupId || null;
    changes.routingGroupId = settings.routingGroupId ? String(settings.routingGroupId) : null;
  }
  if (input.workingHours !== undefined) {
    settings.workingHours = validateWorkingHours(input.workingHours);
    changes.workingHours = settings.workingHours.toObject?.() || settings.workingHours;
  }
  await settings.save();
  if (Object.keys(changes).length) await recordWorkspaceAuditEvent({ workspaceId, actorId, entityType: "routing", action: "routing.settings_changed", changes });
  return getWorkspaceRouting(workspaceId);
};

const isWithinWorkingHours = ({ enabled, timeZone, schedule }) => {
  if (!enabled) return true;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(values.weekday);
  const day = schedule.find((item) => item.day === dayIndex);
  const current = `${values.hour}:${values.minute}`;
  return Boolean(day?.enabled && current >= day.start && current < day.end);
};

export const autoAssignConversation = async (conversation) => {
  let settings = await WorkspaceSettings.findOne({ workspaceId: conversation.userId, routingMode: { $in: ["available_round_robin", "available_least_open"] } }).lean();
  if (!settings) return conversation;
  if (!isWithinWorkingHours(settings.workingHours || { enabled: false })) return conversation;

  let lockToken = null;
  if (settings.maxOpenConversations > 0) {
    lockToken = randomUUID();
    let locked = null;
    for (let attempt = 0; attempt < 10 && !locked; attempt += 1) {
      locked = await WorkspaceSettings.findOneAndUpdate(
        { workspaceId: conversation.userId, routingMode: { $in: ["available_round_robin", "available_least_open"] }, maxOpenConversations: { $gt: 0 }, $or: [{ assignmentLockUntil: null }, { assignmentLockUntil: { $lte: new Date() } }] },
        { $set: { assignmentLockToken: lockToken, assignmentLockUntil: new Date(Date.now() + 30_000) } },
        { new: true }
      ).lean();
      if (!locked) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!locked) return conversation;
    settings = locked;
  }

  const contact = conversation.contactId ? await Contact.findOne({ _id: conversation.contactId, userId: conversation.userId }).select("adAttribution").lean() : null;
  const routingGroupId = contact?.adAttribution?.routingGroupId || settings.routingGroupId;
  const group = routingGroupId ? settings.groups?.find((item) => String(item._id) === String(routingGroupId)) : null;
  if (routingGroupId && !group) {
    if (lockToken) await WorkspaceSettings.updateOne({ workspaceId: conversation.userId, assignmentLockToken: lockToken }, { $set: { assignmentLockToken: null, assignmentLockUntil: null } });
    return conversation;
  }
  const memberFilter = group ? { _id: { $in: group.memberIds } } : {};

  let members = [];
  let assigned = null;
  try {
    members = await User.find({
      workspaceId: conversation.userId,
      memberStatus: "active",
      availability: "available",
      workspaceRole: { $in: ["agent", "manager"] },
      ...memberFilter,
    }).select("_id").sort({ _id: 1 }).lean();
    if (members.length && (settings.maxOpenConversations > 0 || settings.routingMode === "available_least_open")) {
      const counts = await Conversation.aggregate([
        { $match: { userId: conversation.userId, assignedTo: { $in: members.map((member) => member._id) }, status: "open", archived: { $ne: true } } },
        { $group: { _id: "$assignedTo", count: { $sum: 1 } } },
      ]);
      const countByMember = new Map(counts.map((item) => [String(item._id), item.count]));
      const openCounts = members.map((member) => ({ member, count: countByMember.get(String(member._id)) || 0 }));
      const eligible = settings.maxOpenConversations > 0 ? openCounts.filter(({ count }) => count < settings.maxOpenConversations) : openCounts;
      if (settings.routingMode === "available_least_open" && eligible.length) {
        const lowest = Math.min(...eligible.map(({ count }) => count));
        members = eligible.filter(({ count }) => count === lowest).map(({ member }) => member);
      } else {
        members = eligible.map(({ member }) => member);
      }
    }
    if (members.length) {
      // Atomic cursor rotates ties and protects round-robin distribution across workers.
      const cursor = await WorkspaceSettings.findOneAndUpdate(
        { workspaceId: conversation.userId, routingMode: { $in: ["available_round_robin", "available_least_open"] } },
        { $inc: { routingCursor: 1 } },
        { new: true }
      ).select("routingCursor").lean();
      if (cursor) {
        const assignee = members[(cursor.routingCursor - 1) % members.length]._id;
        assigned = await Conversation.findOneAndUpdate(
          { _id: conversation._id, userId: conversation.userId, assignedTo: null },
          { $set: { assignedTo: assignee } },
          { new: true }
        );
      }
    } else {
      members = [];
    }
  } finally {
    if (lockToken) await WorkspaceSettings.updateOne({ workspaceId: conversation.userId, assignmentLockToken: lockToken }, { $set: { assignmentLockToken: null, assignmentLockUntil: null } });
  }
  if (!assigned) return conversation;
  await recordWorkspaceAuditEvent({ workspaceId: conversation.userId, entityType: "conversation", entityId: conversation._id, action: "conversation.assignment_changed", changes: { from: null, to: String(assigned.assignedTo) }, source: "automatic" });
  await notifyConversationAssignment({ workspaceId: conversation.userId, conversation: assigned, recipientId: assigned.assignedTo });
  return assigned;
};
