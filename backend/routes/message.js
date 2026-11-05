import express from "express";

import { sendMessageController } from "../controllers/message.js";

import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.post(
  "/send",
  authMiddleware,
  sendMessageController
);

export default router;