import express from "express";
import { createPaymentLink, listPaymentLinks, razorpayWebhook } from "../controllers/payments.js";
import { authMiddleware, blockAnalystWrites, requireWorkspaceRoles } from "../middleware/auth.js";

const router = express.Router();
router.post("/razorpay/webhook", razorpayWebhook);
router.use(authMiddleware, blockAnalystWrites);
router.get("/links", listPaymentLinks);
router.post("/links", requireWorkspaceRoles("owner", "admin", "manager", "agent"), createPaymentLink);
export default router;
