import express from "express";

import { addInternalNoteController, getMessageMediaController, sendMediaMessageController, sendMessageController } from "../controllers/message.js";

import { authMiddleware, blockAnalystWrites } from "../middleware/auth.js";
import { uploadMedia } from "../middleware/uploadMedia.js";

const router = express.Router();

router.post("/note", authMiddleware, blockAnalystWrites, addInternalNoteController);
router.post("/media", authMiddleware, blockAnalystWrites, uploadMedia, sendMediaMessageController);
router.get("/:messageId/media", authMiddleware, getMessageMediaController);

router.post(
  "/send",
  authMiddleware,
  blockAnalystWrites,
  sendMessageController
);

export default router;
