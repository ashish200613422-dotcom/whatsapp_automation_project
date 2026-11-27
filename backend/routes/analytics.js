import express from "express";
import { dashboardAnalytics, workspaceReport } from "../controllers/analytics.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();
router.get("/dashboard", authMiddleware, dashboardAnalytics);
router.get("/reports/:reportType", authMiddleware, workspaceReport);
export default router;
