import express from "express";
import {
  createCannedResponseController,
  deleteCannedResponseController,
  listCannedResponsesController,
  updateCannedResponseController,
} from "../controllers/cannedResponse.js";
import { authMiddleware, blockAnalystWrites } from "../middleware/auth.js";

const router = express.Router();
router.use(authMiddleware);
router.get("/", listCannedResponsesController);
router.post("/", blockAnalystWrites, createCannedResponseController);
router.patch("/:responseId", blockAnalystWrites, updateCannedResponseController);
router.delete("/:responseId", blockAnalystWrites, deleteCannedResponseController);

export default router;
