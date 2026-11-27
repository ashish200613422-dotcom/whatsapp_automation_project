import {
  acceptWorkspaceInvitation,
  createWorkspaceInvitation,
  getWorkspaceInvitation,
  listWorkspaceMembers,
  revokeWorkspaceMember,
  updateWorkspaceMember,
} from "../services/team.js";
import { getWorkspaceRouting, updateWorkspaceRouting } from "../services/workspaceRouting.js";
import { listWorkspaceAuditEvents } from "../services/workspaceAudit.js";

export const getAuditEvents = async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 25);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be between 1 and 100" });
    }
    return res.json({ success: true, ...await listWorkspaceAuditEvents(req.user.id, { page, limit }) });
  } catch (error) { return next(error); }
};

export const getRouting = async (req, res, next) => {
  try { return res.json({ success: true, routing: await getWorkspaceRouting(req.user.id) }); }
  catch (error) { return next(error); }
};

export const updateRouting = async (req, res, next) => {
  try { return res.json({ success: true, routing: await updateWorkspaceRouting(req.user.id, req.body, req.user.memberId) }); }
  catch (error) { return next(error); }
};

export const listMembers = async (req, res, next) => {
  try { return res.json({ success: true, members: await listWorkspaceMembers(req.user.id) }); }
  catch (error) { return next(error); }
};

export const inviteMember = async (req, res, next) => {
  try {
    const invitation = await createWorkspaceInvitation({ workspaceId: req.user.id, invitedBy: req.user.memberId, actorRole: req.user.role, email: req.body.email, role: req.body.role });
    return res.status(201).json({ success: true, invitation });
  } catch (error) { return next(error); }
};

export const updateMember = async (req, res, next) => {
  try {
    const member = await updateWorkspaceMember({ workspaceId: req.user.id, memberId: req.params.memberId, actorId: req.user.memberId, actorRole: req.user.role, role: req.body.role, availability: req.body.availability });
    return res.json({ success: true, member });
  } catch (error) { return next(error); }
};

export const removeMember = async (req, res, next) => {
  try {
    await revokeWorkspaceMember({ workspaceId: req.user.id, memberId: req.params.memberId, actorId: req.user.memberId, actorRole: req.user.role });
    return res.json({ success: true });
  } catch (error) { return next(error); }
};

export const getInvitation = async (req, res, next) => {
  try { return res.json({ success: true, invitation: await getWorkspaceInvitation(req.params.token) }); }
  catch (error) { return next(error); }
};

export const acceptInvitation = async (req, res, next) => {
  try { return res.status(201).json({ success: true, member: await acceptWorkspaceInvitation({ token: req.params.token, ...req.body }) }); }
  catch (error) { return next(error); }
};
