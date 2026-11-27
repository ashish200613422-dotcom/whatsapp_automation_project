import {
    createCampaignService,
    getCampaignsService,
    getCampaignByIdService,
    updateCampaignService,
    deleteCampaignService,
    executeCampaignService,
    pauseCampaignService,
    resumeCampaignService,
    getCampaignAnalyticsService,
    cancelScheduledCampaignService,
    previewCampaignService,
    duplicateCampaignService,
    retryFailedCampaignService,
} from "../services/campaign.js";

import {
    getWhatsAppAccessToken
} from "../services/whatsappAccount.js";
import { recordCampaignConversion } from "../services/campaignEvents.js";


// ========================================
// CREATE CAMPAIGN
// ========================================

export const previewCampaign = async (req, res) => {
    try {
        const preview = await previewCampaignService(req.user.id, req.body);
        return res.json({ success: true, preview });
    } catch (error) {
        return res.status(error.statusCode || 400).json({ success: false, message: error.message || "Unable to preview campaign" });
    }
};

export const createCampaign = async (req, res) => {

    try {

        const campaign = await createCampaignService(
            req.user.id,
            req.body
        );

        res.status(201).json({

            success: true,

            message: "Campaign created successfully",

            campaign

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// GET ALL CAMPAIGNS
// ========================================

export const getCampaigns = async (req, res) => {

    try {

        const campaigns = await getCampaignsService(
            req.user.id
        );

        res.status(200).json({

            success: true,

            campaigns

        });

    } catch (error) {

        res.status(500).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// GET CAMPAIGN BY ID
// ========================================

export const getCampaignById = async (req, res) => {

    try {

        const campaign = await getCampaignByIdService(

            req.user.id,

            req.params.id

        );

        res.status(200).json({

            success: true,

            campaign

        });

    } catch (error) {

        res.status(404).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// UPDATE CAMPAIGN
// ========================================

export const updateCampaign = async (req, res) => {

    try {

        const campaign = await updateCampaignService(

            req.user.id,

            req.params.id,

            req.body

        );

        res.status(200).json({

            success: true,

            message: "Campaign updated successfully",

            campaign

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// DELETE CAMPAIGN
// ========================================

export const deleteCampaign = async (req, res) => {

    try {

        await deleteCampaignService(

            req.user.id,

            req.params.id

        );

        res.status(200).json({

            success: true,

            message: "Campaign deleted successfully"

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// START CAMPAIGN
// ========================================

export const startCampaign = async (req, res) => {

    try {

        const campaign = await getCampaignByIdService(

            req.user.id,

            req.params.id

        );

        if (!["draft", "paused"].includes(campaign.status)) {

            return res.status(400).json({

                success: false,

                message: "Campaign cannot be started"

            });

        }

        const accessToken = await getWhatsAppAccessToken(
            req.user.id,
            campaign.phoneNumberId
        );

        const recoverInterrupted = campaign.status === "paused";
        campaign.status = "running";
        campaign.workerLeaseUntil = new Date(Date.now() + 10 * 60 * 1000);

        await campaign.save();

        executeCampaignService(

            campaign._id.toString(),

            accessToken,
            { recoverInterrupted }

        ).catch(console.error);

        res.status(200).json({

            success: true,

            message: "Campaign execution started",

            campaign

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// PAUSE CAMPAIGN
// ========================================

export const pauseCampaign = async (req, res) => {

    try {

        const campaign = await pauseCampaignService(

            req.user.id,

            req.params.id

        );

        res.status(200).json({

            success: true,

            message: "Campaign paused successfully",

            campaign

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// RESUME CAMPAIGN
// ========================================

export const resumeCampaign = async (req, res) => {

    try {

        const campaign = await getCampaignByIdService(

            req.user.id,

            req.params.id

        );

        const accessToken = await getWhatsAppAccessToken(
            req.user.id,
            campaign.phoneNumberId
        );

        const updatedCampaign = await resumeCampaignService(

            req.user.id,

            req.params.id,

            accessToken

        );

        res.status(200).json({

            success: true,

            message: "Campaign resumed successfully",

            campaign: updatedCampaign

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};


// ========================================
// CAMPAIGN ANALYTICS
// ========================================

export const getCampaignAnalytics = async (req, res) => {

    try {

        const analytics = await getCampaignAnalyticsService(

            req.user.id,

            req.params.id

        );

        res.status(200).json({

            success: true,

            analytics

        });

    } catch (error) {

        res.status(400).json({

            success: false,

            message: error.message

        });

    }

};

export const cancelScheduledCampaign = async (req, res) => {
    try {
        const campaign = await cancelScheduledCampaignService(req.user.id, req.params.id);
        return res.status(200).json({ success: true, campaign });
    } catch (error) {
        return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
};

export const recordConversion = async (req, res) => {
    try {
        const result = await recordCampaignConversion(req.user.id, req.params.id, req.body);
        return res.status(result.duplicate ? 200 : 201).json({ success: true, ...result });
    } catch (error) {
        return res.status(error.statusCode || 400).json({ success: false, message: error.message || "Unable to record conversion" });
    }
};

export const duplicateCampaign = async (req, res) => {
    try {
        const campaign = await duplicateCampaignService(req.user.id, req.params.id);
        return res.status(201).json({ success: true, campaign });
    } catch (error) {
        return res.status(error.statusCode || 400).json({ success: false, message: error.message || "Unable to duplicate campaign" });
    }
};

export const retryFailedCampaign = async (req, res) => {
    try {
        const campaign = await retryFailedCampaignService(req.user.id, req.params.id);
        return res.status(201).json({ success: true, campaign });
    } catch (error) {
        return res.status(error.statusCode || 400).json({ success: false, message: error.message || "Unable to retry failed recipients" });
    }
};
