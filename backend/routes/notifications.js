import express from "express";
import { getPreferences, listNotifications, markNotificationsRead, patchPreferences } from "../controllers/notifications.js";
import { authMiddleware, blockAnalystWrites } from "../middleware/auth.js";

const router = express.Router();
router.use(authMiddleware);
router.get("/", listNotifications);
router.patch("/:notificationId/read", blockAnalystWrites, markNotificationsRead);
router.get("/preferences", getPreferences);
router.patch("/preferences", blockAnalystWrites, patchPreferences);

export default router;
