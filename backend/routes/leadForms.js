import express from "express";
import { authMiddleware, blockAnalystWrites, requireWorkspaceRoles } from "../middleware/auth.js";
import { formSubmissionLimiter } from "../middleware/formSubmissionLimiter.js";
import { createForm, getFormPublic, getFormSubmissions, listForms, patchForm, postFormSubmission, removeForm } from "../controllers/leadForms.js";

const router = express.Router();
router.get("/public/:slug", getFormPublic);
router.post("/public/:slug/submissions", formSubmissionLimiter, postFormSubmission);
router.use(authMiddleware, blockAnalystWrites);
router.get("/", listForms);
router.post("/", requireWorkspaceRoles("owner", "admin", "manager"), createForm);
router.patch("/:formId", requireWorkspaceRoles("owner", "admin", "manager"), patchForm);
router.delete("/:formId", requireWorkspaceRoles("owner", "admin"), removeForm);
router.get("/submissions", getFormSubmissions);
export default router;
