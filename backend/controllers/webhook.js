import config from "../core/config.js";

import {
    processWebhookEvent
} from "../services/webhook.js";

import {
    verifyMetaSignature
} from "../utils/verifyMetaSignature.js";


// =================================
// GET: Verify Webhook
// =================================

export const verifyWebhook = (req, res) => {

    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    console.log("Webhook verification request received");
    console.log("Mode:", mode);
    console.log("Token received:", token ? "Present" : "Missing");
    console.log("Token configured:", config.webhookVerifyToken ? "Present" : "Missing");
    console.log("Token matches:", token === config.webhookVerifyToken);
    console.log("Challenge:", challenge);

    if (mode === "subscribe" && token === config.webhookVerifyToken) {
        console.log("Webhook verified successfully");

        return res.status(200).send(challenge);
    }

    return res.sendStatus(403);
};


// =================================
// POST: Receive Webhook Events
// =================================

export const receiveWebhook = async (req, res) => {

    try {

        // Verify Meta signature

        const isValid = verifyMetaSignature(req);

        if (!isValid) {

            console.log("Invalid Meta webhook signature");

            return res.sendStatus(401);
        }


        const body = req.body;


        // Check whether event is from WhatsApp

        if (body.object !== "whatsapp_business_account") {

            return res.sendStatus(404);
        }


        // Process webhook events

        await processWebhookEvent(body);


        // Acknowledge Meta

        return res.sendStatus(200);


    } catch (error) {

        console.error("Webhook error:", error);

        return res.sendStatus(500);

    }

};