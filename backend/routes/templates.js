import express from "express";

import {
    createTemplateController,
    listTemplatesController,
    deleteTemplateController,
    updateTemplateController,
    uploadTemplateMediaSampleController
} from "../controllers/templates.js";

import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";
import { uploadMedia } from "../middleware/uploadMedia.js";

const router = express.Router();

router.use(authMiddleware);
const manageTemplates = requireWorkspaceRoles("owner", "admin", "manager");

router.post("/", manageTemplates, createTemplateController);
router.post("/media-sample", manageTemplates, uploadMedia, uploadTemplateMediaSampleController);

router.get("/", listTemplatesController);

router.delete("/:templateId", manageTemplates, deleteTemplateController);
router.patch("/:templateId", manageTemplates, updateTemplateController);

export default router;
