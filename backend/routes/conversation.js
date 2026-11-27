import express from "express";

import {
  getConversationsController,
  getConversationHistoryController,
  getMessagesController,
  markAsReadController,
  updateStatusController,
  archiveController,
  assignmentController,
  priorityController,
} from "../controllers/conversation.js";

import { authMiddleware, blockAnalystWrites } from "../middleware/auth.js";

const router = express.Router();
router.use(authMiddleware);
router.use(blockAnalystWrites);

router.get(
  "/",
  getConversationsController
);

router.get("/history", getConversationHistoryController);

router.get(
  "/:conversationId/messages",
  getMessagesController
);

router.patch(
  "/:conversationId/status",
  updateStatusController
);

router.patch(
  "/:conversationId/archive",
  archiveController
);

router.patch("/:conversationId/assignment", assignmentController);
router.patch("/:conversationId/priority", priorityController);

router.patch(
  "/:conversationId/read",
  markAsReadController
);

export default router;
