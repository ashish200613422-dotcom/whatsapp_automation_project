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
    getCampaignAnalytics
} from "../controllers/campaign.js";

import {
    authMiddleware
} from "../middleware/auth.js";


const router = express.Router();


// All campaign routes require authentication

router.use(authMiddleware);


// CREATE

router.post(
    "/",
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
    updateCampaign
);


// DELETE

router.delete(
    "/:id",
    deleteCampaign
);


// START

router.post(
    "/:id/start",
    startCampaign
);


// PAUSE

router.post(
    "/:id/pause",
    pauseCampaign
);


// RESUME

router.post(
    "/:id/resume",
    resumeCampaign
);


export default router;