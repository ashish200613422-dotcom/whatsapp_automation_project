import express from "express";
import {
  createApiKey,
  createEndpoint,
  createStore,
  ingestCampaignConversion,
  ingestCommerceEvent,
  listApiKeys,
  listEndpoints,
  listLogs,
  listStores,
  removeEndpoint,
  removeStore,
  revokeApiKey,
  testEndpoint,
  shopifyOrderWebhook,
  patchStore,
  updateEndpoint,
} from "../controllers/integrations.js";
import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";
import { integrationApiKey } from "../middleware/integrationApiKey.js";

const router = express.Router();
router.get("/v1/health", (req, res) => res.json({ success: true, service: "loopline-integrations", version: 1 }));
router.post("/v1/events/commerce", integrationApiKey("events:write"), ingestCommerceEvent);
router.post("/v1/events/campaign-conversion", integrationApiKey("events:write"), ingestCampaignConversion);
router.post("/shopify/webhooks/:storeId", shopifyOrderWebhook);

router.use(authMiddleware);
router.get("/endpoints", requireWorkspaceRoles("owner", "admin"), listEndpoints);
router.get("/shopify/stores", requireWorkspaceRoles("owner", "admin"), listStores);
router.post("/shopify/stores", requireWorkspaceRoles("owner", "admin"), createStore);
router.patch("/shopify/stores/:storeId", requireWorkspaceRoles("owner", "admin"), patchStore);
router.delete("/shopify/stores/:storeId", requireWorkspaceRoles("owner", "admin"), removeStore);
router.post("/endpoints", requireWorkspaceRoles("owner", "admin"), createEndpoint);
router.patch("/endpoints/:endpointId", requireWorkspaceRoles("owner", "admin"), updateEndpoint);
router.delete("/endpoints/:endpointId", requireWorkspaceRoles("owner", "admin"), removeEndpoint);
router.post("/endpoints/:endpointId/test", requireWorkspaceRoles("owner", "admin"), testEndpoint);
router.get("/keys", requireWorkspaceRoles("owner", "admin"), listApiKeys);
router.post("/keys", requireWorkspaceRoles("owner", "admin"), createApiKey);
router.delete("/keys/:keyId", requireWorkspaceRoles("owner", "admin"), revokeApiKey);
router.get("/logs", requireWorkspaceRoles("owner", "admin", "manager"), listLogs);
export default router;
