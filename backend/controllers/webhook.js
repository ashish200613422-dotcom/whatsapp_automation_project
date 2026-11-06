import config from "../core/config.js";

import {
    processWebhookEvent
} from "../services/webhook.js";

import {
    verifyMetaSignature
} from "../utils/verifyMetaSignature.js";

import {
    processIncomingMessage,
} from "../services/workflowEngine.js";

import WhatsAppAccount from "../models/WhatsAppAccount.js";


// =================================
// GET: Verify Webhook
// =================================

export const verifyWebhook = (req, res) => {

    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    console.log("Webhook verification request received");

    if (
        mode === "subscribe" &&
        token === config.webhookVerifyToken
    ) {

        console.log("Webhook verified successfully");

        return res.status(200).send(challenge);
    }

    console.log("Webhook verification failed");

    return res.sendStatus(403);
};


// =================================
// POST: Receive Webhook Events
// =================================

export const receiveWebhook = async (req, res) => {

    try {

        // 1. Verify Meta signature

        const isValid = verifyMetaSignature(req);

        if (!isValid) {

            console.log("Invalid Meta webhook signature");

            return res.sendStatus(401);
        }


        // 2. Get webhook body

        const body = req.body;


        // 3. Check WhatsApp event

        if (body.object !== "whatsapp_business_account") {

            return res.sendStatus(404);
        }


        // 4. Process existing webhook functionality

        await processWebhookEvent(body);


        // 5. Acknowledge Meta

        res.sendStatus(200);


        // 6. Process incoming messages for automation

        for (const entry of body.entry || []) {

            for (const change of entry.changes || []) {

                if (change.field !== "messages") {
                    continue;
                }

                const value = change.value;

                const phoneNumberId =
                    value.metadata?.phone_number_id;

                if (!phoneNumberId) {
                    continue;
                }


                // Find connected WhatsApp business account

                const account = await WhatsAppAccount.findOne({
                    phoneNumberId,
                });


                if (!account) {

                    console.log(
                        "WhatsApp account not found:",
                        phoneNumberId
                    );

                    continue;
                }


                // Process incoming customer messages

                for (const message of value.messages || []) {

                    // Currently supporting text messages

                    if (message.type !== "text") {
                        continue;
                    }

                    const customerNumber = message.from;

                    const messageId = message.id;

                    const messageText =
                        message.text?.body?.trim();


                    if (
                        !customerNumber ||
                        !messageId ||
                        !messageText
                    ) {
                        continue;
                    }


                    console.log(
                        "Incoming customer message:",
                        messageText
                    );


                    // Send message to workflow engine

                    try {

                        await processIncomingMessage({

                            userId: account.userId,

                            phoneNumberId,

                            customerNumber,

                            messageId,

                            messageText,

                        });

                    } catch (workflowError) {

                        console.error(
                            "Workflow processing failed:",
                            workflowError.message
                        );

                    }

                }

            }

        }

    } catch (error) {

        console.error(
            "Webhook error:",
            error
        );

        if (!res.headersSent) {
            return res.sendStatus(500);
        }

    }

};