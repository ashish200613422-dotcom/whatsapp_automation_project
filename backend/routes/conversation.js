import express from "express";

import {
  getConversationsController,
  getMessagesController,
  markAsReadController,
} from "../controllers/conversation.js";

import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.get(
  "/",
  authMiddleware,
  getConversationsController
);

router.get(
  "/:conversationId/messages",
  authMiddleware,
  getMessagesController
);

router.patch(
  "/:conversationId/read",
  authMiddleware,
  markAsReadController
);

export default router;