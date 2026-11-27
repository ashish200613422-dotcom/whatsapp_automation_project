import {
  listMemberNotifications,
  markMemberNotificationsRead,
  updateNotificationPreferences,
} from "../services/notifications.js";
import User from "../models/user.js";
import { emailNotificationsConfigured } from "../services/email.js";

export const listNotifications = async (req, res, next) => {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 25);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: "page must be positive and limit must be between 1 and 100" });
    }
    return res.json({ success: true, ...await listMemberNotifications({ workspaceId: req.user.id, recipientId: req.user.memberId, page, limit }) });
  } catch (error) { return next(error); }
};

export const markNotificationsRead = async (req, res, next) => {
  try {
    await markMemberNotificationsRead({ workspaceId: req.user.id, recipientId: req.user.memberId, notificationId: req.params.notificationId });
    return res.json({ success: true });
  } catch (error) { return next(error); }
};

export const getPreferences = async (req, res, next) => {
  try {
    const member = await User.findOne({ _id: req.user.memberId, workspaceId: req.user.id }).select("notificationPreferences").lean();
    const notificationPreferences = { inAppMessages: true, inAppAssignments: true, emailMessages: false, emailAssignments: false, ...member?.notificationPreferences };
    return res.json({ success: true, preferences: notificationPreferences, emailConfigured: emailNotificationsConfigured() });
  } catch (error) { return next(error); }
};

export const patchPreferences = async (req, res, next) => {
  try {
    const preferences = await updateNotificationPreferences({ memberId: req.user.memberId, workspaceId: req.user.id, preferences: req.body });
    return res.json({ success: true, preferences });
  } catch (error) { return next(error); }
};
