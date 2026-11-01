import express from "express";

import {
    createTemplateController,
    listTemplatesController,
    deleteTemplateController
} from "../controllers/templates.js";

import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

router.use(authMiddleware);

router.post("/", createTemplateController);

router.get("/:wabaId", listTemplatesController);

router.delete("/:templateId", deleteTemplateController);

export default router;