import express from "express";
import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";
import { finishMetaAdsOAuth, getMetaAdsStatus, getMetaLeadReport, postMetaPageSubscription, receiveMetaAdsWebhook, removeMetaAdsConnection, saveMetaLeadRules, startMetaAdsOAuth, verifyMetaAdsWebhook } from "../controllers/metaAds.js";

const router = express.Router();
router.get("/callback", finishMetaAdsOAuth);
router.get("/webhook", verifyMetaAdsWebhook);
router.post("/webhook", receiveMetaAdsWebhook);
router.use(authMiddleware);
router.get("/connect", requireWorkspaceRoles("owner", "admin"), startMetaAdsOAuth);
router.get("/connection", getMetaAdsStatus);
router.post("/pages/:pageId/subscribe", requireWorkspaceRoles("owner", "admin"), postMetaPageSubscription);
router.patch("/lead-rules", requireWorkspaceRoles("owner", "admin"), saveMetaLeadRules);
router.delete("/connection", requireWorkspaceRoles("owner", "admin"), removeMetaAdsConnection);
router.get("/leads", requireWorkspaceRoles("owner", "admin", "manager", "analyst"), getMetaLeadReport);
export default router;
