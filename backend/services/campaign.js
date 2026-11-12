import Campaign from "../models/Campaign.js";
import Contact from "../models/contacts.js";

import {
    sendCampaignMessage
} from "./metaCampaign.js";

import {
    calculateCampaignStats
} from "../utils/campaignHelpers.js";


// ========================================
// CREATE CAMPAIGN
// ========================================

export const createCampaignService = async (
    userId,
    data
) => {

    const recipients = data.recipients || [];

    if (!recipients.length) {
        throw new Error("Recipients are required");
    }

    if (recipients.some(r => r.optedIn !== true)) {
        throw new Error(
            "All recipients must have WhatsApp opt-in"
        );
    }

    const blocked = await Contact.exists({ userId, phone: { $in: recipients.map((r) => String(r.phone)) }, $or: [{ optedIn: false }, { optedOut: true }, { suppressed: true }] });
    if (blocked) throw new Error("A recipient is opted out or suppressed and cannot be added to a campaign");

    const campaign = await Campaign.create({

        userId,

        name: data.name,

        description: data.description,

        type: data.type,

        templateName: data.templateName,

        language: data.language || "en",

        components: data.components || [],

        phoneNumberId: data.phoneNumberId,

        recipients,

        status: data.scheduledAt
            ? "scheduled"
            : "draft",

        scheduledAt: data.scheduledAt || null,

        stats: {
            total: recipients.length,
            sent: 0,
            delivered: 0,
            read: 0,
            failed: 0
        }

    });

    return campaign;

};


// ========================================
// GET ALL CAMPAIGNS
// ========================================

export const getCampaignsService = async (userId) => {

    return await Campaign.find({
        userId
    })
        .select("-recipients")
        .sort({ createdAt: -1 });

};


// ========================================
// GET SINGLE CAMPAIGN
// ========================================

export const getCampaignByIdService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId

    });

    if (!campaign) {
        throw new Error("Campaign not found");
    }

    return campaign;

};


// ========================================
// UPDATE CAMPAIGN
// ========================================

export const updateCampaignService = async (
    userId,
    campaignId,
    data
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "draft"

    });

    if (!campaign) {
        throw new Error(
            "Only draft campaigns can be updated"
        );
    }

    const allowedFields = [
        "name",
        "description",
        "type",
        "templateName",
        "language",
        "components",
        "phoneNumberId",
        "recipients",
        "scheduledAt"
    ];

    allowedFields.forEach((field) => {

        if (data[field] !== undefined) {
            campaign[field] = data[field];
        }

    });

    if (
        campaign.recipients.some(
            recipient => recipient.optedIn !== true
        )
    ) {
        throw new Error(
            "All recipients must have WhatsApp opt-in"
        );
    }

    const blocked = await Contact.exists({ userId, phone: { $in: campaign.recipients.map((r) => String(r.phone)) }, $or: [{ optedIn: false }, { optedOut: true }, { suppressed: true }] });
    if (blocked) throw new Error("A recipient is opted out or suppressed and cannot be added to a campaign");

    campaign.stats = calculateCampaignStats(
        campaign.recipients
    );

    return await campaign.save();

};


// ========================================
// DELETE CAMPAIGN
// ========================================

export const deleteCampaignService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "draft"

    });

    if (!campaign) {
        throw new Error(
            "Only draft campaigns can be deleted"
        );
    }

    await campaign.deleteOne();

    return true;

};


// ========================================
// CAMPAIGN EXECUTION
// ========================================

const sleep = (ms) => {

    return new Promise(resolve => setTimeout(resolve, ms));

};


const runningCampaigns = new Set();


export const executeCampaignService = async (
    campaignId,
    accessToken
) => {

    if (runningCampaigns.has(campaignId)) {
        return;
    }

    runningCampaigns.add(campaignId);

    try {

        const campaign = await Campaign.findById(
            campaignId
        );

        if (!campaign || campaign.status !== "running") {
            return;
        }

        campaign.startedAt ||= new Date();

        await campaign.save();

        for (let i = 0; i < campaign.recipients.length; i++) {

            const recipient = campaign.recipients[i];

            // Stop if paused
            const currentCampaign = await Campaign.findById(
                campaignId
            );

            if (
                !currentCampaign ||
                currentCampaign.status !== "running"
            ) {
                return;
            }

            // Skip already processed recipients
            if (recipient.status !== "pending") {
                continue;
            }

            // Never send without opt-in
            if (recipient.optedIn !== true) {

                recipient.status = "failed";

                recipient.error = "Missing WhatsApp opt-in";

                continue;

            }

            const currentlyBlocked = await Contact.exists({ userId: campaign.userId, phone: String(recipient.phone), $or: [{ optedIn: false }, { optedOut: true }, { suppressed: true }] });
            if (currentlyBlocked) {
                recipient.status = "failed";
                recipient.error = "Contact is opted out or suppressed";
                continue;
            }

            const result = await sendCampaignMessage({

                phoneNumberId: campaign.phoneNumberId,

                accessToken,

                phone: recipient.phone,

                templateName: campaign.templateName,

                language: campaign.language,

                components: campaign.components

            });

            if (result.success) {

                recipient.status = "sent";

                recipient.messageId = result.messageId;

                recipient.sentAt = new Date();

                recipient.error = null;

            } else {

                recipient.status = "failed";

                recipient.error = result.error;

            }

            campaign.stats = calculateCampaignStats(
                campaign.recipients
            );

            await campaign.save();

            // Basic rate control. Adjust according to Meta limits.
            await sleep(1000);

        }

        const finalCampaign = await Campaign.findById(
            campaignId
        );

        if (
            finalCampaign &&
            finalCampaign.status === "running"
        ) {

            finalCampaign.status = "completed";

            finalCampaign.completedAt = new Date();

            finalCampaign.stats = calculateCampaignStats(
                finalCampaign.recipients
            );

            await finalCampaign.save();

        }

    } catch (error) {

        console.error(
            "Campaign execution error:",
            error
        );

        await Campaign.findByIdAndUpdate(
            campaignId,
            {
                status: "failed"
            }
        );

    } finally {

        runningCampaigns.delete(campaignId);

    }

};


// ========================================
// PAUSE CAMPAIGN
// ========================================

export const pauseCampaignService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOneAndUpdate(

        {
            _id: campaignId,
            userId,
            status: "running"
        },

        {
            status: "paused"
        },

        {
            new: true
        }

    );

    if (!campaign) {
        throw new Error("Running campaign not found");
    }

    return campaign;

};


// ========================================
// RESUME CAMPAIGN
// ========================================

export const resumeCampaignService = async (
    userId,
    campaignId,
    accessToken
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId,

        status: "paused"

    });

    if (!campaign) {
        throw new Error("Paused campaign not found");
    }

    campaign.status = "running";

    await campaign.save();

    executeCampaignService(
        campaign._id.toString(),
        accessToken
    ).catch(console.error);

    return campaign;

};


// ========================================
// CAMPAIGN ANALYTICS
// ========================================

export const getCampaignAnalyticsService = async (
    userId,
    campaignId
) => {

    const campaign = await Campaign.findOne({

        _id: campaignId,

        userId

    });

    if (!campaign) {
        throw new Error("Campaign not found");
    }

    campaign.stats = calculateCampaignStats(
        campaign.recipients
    );

    await campaign.save();

    return {

        campaignId: campaign._id,

        name: campaign.name,

        status: campaign.status,

        ...campaign.stats

    };

};
