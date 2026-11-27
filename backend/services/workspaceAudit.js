import WorkspaceAuditEvent from "../models/workspaceAuditEvent.js";
import User from "../models/user.js";

export const recordWorkspaceAuditEvent = async ({ workspaceId, actorId = null, entityType, entityId = null, action, changes = {}, source = "user" }) => {
  return WorkspaceAuditEvent.create({ workspaceId, actorId, entityType, entityId, action, changes, source });
};

export const listWorkspaceAuditEvents = async (workspaceId, { page = 1, limit = 25 } = {}) => {
  const query = { workspaceId };
  const [events, total] = await Promise.all([
    WorkspaceAuditEvent.find(query).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    WorkspaceAuditEvent.countDocuments(query),
  ]);
  const actors = await User.find({ _id: { $in: events.map((event) => event.actorId).filter(Boolean) }, workspaceId })
    .select("_id name email").lean();
  const names = new Map(actors.map((actor) => [String(actor._id), { name: actor.name, email: actor.email }]));
  return {
    events: events.map((event) => ({ ...event, actor: event.actorId ? names.get(String(event.actorId)) || null : null })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
};
