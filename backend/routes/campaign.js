import express from "express";

import {
    createCampaign,
    getCampaigns,
    getCampaignById,
    updateCampaign,
    deleteCampaign,
    startCampaign,
    pauseCampaign,
    resumeCampaign,
    getCampaignAnalytics,
    cancelScheduledCampaign,
    previewCampaign,
    recordConversion,
    duplicateCampaign,
    retryFailedCampaign,
} from "../controllers/campaign.js";

import { authMiddleware, requireWorkspaceRoles } from "../middleware/auth.js";


const router = express.Router();


// All campaign routes require authentication

router.use(authMiddleware);
const manageCampaigns = requireWorkspaceRoles("owner", "admin", "manager");


// CREATE

router.post("/preview", manageCampaigns, previewCampaign);

router.post(
    "/",
    manageCampaigns,
    createCampaign
);


// GET ALL

router.get(
    "/",
    getCampaigns
);


// GET ANALYTICS

router.get(
    "/:id/analytics",
    getCampaignAnalytics
);


// GET SINGLE

router.get(
    "/:id",
    getCampaignById
);


// UPDATE

router.put(
    "/:id",
    manageCampaigns,
    updateCampaign
);


// DELETE

router.delete(
    "/:id",
    manageCampaigns,
    deleteCampaign
);


// START

router.post(
    "/:id/start",
    manageCampaigns,
    startCampaign
);


// PAUSE

router.post(
    "/:id/pause",
    manageCampaigns,
    pauseCampaign
);


// RESUME

router.post(
    "/:id/resume",
    manageCampaigns,
    resumeCampaign
);

router.post("/:id/cancel", manageCampaigns, cancelScheduledCampaign);
router.post("/:id/events/conversion", manageCampaigns, recordConversion);
router.post("/:id/duplicate", manageCampaigns, duplicateCampaign);
router.post("/:id/retry-failed", manageCampaigns, retryFailedCampaign);


export default router;
