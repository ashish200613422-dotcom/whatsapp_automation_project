import config from "../core/config.js";
import { processWebhookEvent } from "../services/webhook.js";
import { verifyMetaSignature } from "../utils/verifyMetaSignature.js";
import { processIncomingMessage } from "../services/workflowEngine.js";
import Message from "../models/message.js";

export const verifyWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && config.webhookVerifyToken && token === config.webhookVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
};

export const receiveWebhook = async (req, res, next) => {
  if (!verifyMetaSignature(req)) return res.sendStatus(401);
  if (req.body?.object !== "whatsapp_business_account") return res.sendStatus(404);

  try {
    const acceptedEvents = await processWebhookEvent(req.body);
    for (const event of acceptedEvents) {
      if (event.kind !== "workflow") continue;
      await processIncomingMessage({
        userId: event.userId,
        phoneNumberId: event.phoneNumberId,
        customerNumber: event.customerPhone,
        messageId: event.messageId,
        messageText: event.text,
      });
      await Message.updateOne({ whatsappMessageId: event.messageId }, { $set: { workflowEnqueuedAt: new Date() } });
    }
    console.info(JSON.stringify({
      level: "info",
      requestId: req.requestId,
      event: "meta_webhook_accepted",
      eventIds: acceptedEvents.map((item) => item.messageId || item.message?.whatsappMessageId).filter(Boolean).slice(0, 100),
      eventCount: acceptedEvents.length,
    }));
    return res.sendStatus(200);
  } catch (error) {
    next(error);
  }
};
