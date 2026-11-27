import IntegrationDelivery from "../models/IntegrationDelivery.js";
import IntegrationEndpoint from "../models/IntegrationEndpoint.js";
import IntegrationLog from "../models/IntegrationLog.js";
import { sendSignedWebhook } from "../services/workflowWebhook.js";

let workerRunning = false;

export const startIntegrationWorker = () => {
  if (workerRunning) return;
  workerRunning = true;
  console.log("Integration delivery worker started");
  let draining = false;

  const drain = async () => {
    if (draining) return;
    draining = true;
    try {
      const now = new Date();
      const deliveries = await IntegrationDelivery.find({
        $or: [
          { status: "pending", $or: [{ nextRunAt: null }, { nextRunAt: { $lte: now } }] },
          { status: "running", leaseUntil: { $lte: now } },
        ],
      }).sort({ createdAt: 1 }).limit(20).lean();

      for (const delivery of deliveries) {
        if (delivery.status === "running") {
          const recovered = await IntegrationDelivery.updateOne({ _id: delivery._id, status: "running", leaseUntil: { $lte: now } }, {
            $set: { status: "unknown", error: "Worker stopped during webhook delivery; the endpoint may have accepted the event.", leaseUntil: null },
          });
          if (recovered.modifiedCount) await IntegrationLog.create({ workspaceId: delivery.workspaceId, endpointId: delivery.endpointId, direction: "outbound", eventType: delivery.eventType, externalId: delivery.eventId, status: "unknown", message: "Delivery outcome is unconfirmed after worker recovery" });
          continue;
        }

        const claimed = await IntegrationDelivery.findOneAndUpdate(
          { _id: delivery._id, status: "pending", $or: [{ nextRunAt: null }, { nextRunAt: { $lte: now } }] },
          { $set: { status: "running", leaseUntil: new Date(Date.now() + 180_000) }, $inc: { attempts: 1 } },
          { new: true }
        );
        if (!claimed) continue;

        let acceptedExternally = false;
        try {
          const endpoint = await IntegrationEndpoint.findOne({ _id: claimed.endpointId, userId: claimed.workspaceId, active: true }).select("+signingSecretEncrypted").lean();
          if (!endpoint) throw Object.assign(new Error("Webhook endpoint is missing or inactive"), { retryable: false });
          const sent = await sendSignedWebhook({
            url: endpoint.url,
            signingSecretEncrypted: endpoint.signingSecretEncrypted,
            payload: claimed.payload,
            idempotencyKey: `integration:${claimed.endpointId}:${claimed.eventId}`,
            timeoutSeconds: endpoint.timeoutSeconds,
          });
          acceptedExternally = true;
          await IntegrationDelivery.updateOne({ _id: claimed._id, status: "running" }, { $set: { status: "delivered", httpStatus: sent.statusCode, leaseUntil: null, nextRunAt: null, error: null } });
          await IntegrationLog.create({ workspaceId: claimed.workspaceId, endpointId: claimed.endpointId, direction: "outbound", eventType: claimed.eventType, externalId: claimed.eventId, status: "delivered", httpStatus: sent.statusCode, message: "Webhook delivered" });
        } catch (error) {
          if (acceptedExternally) {
            await IntegrationDelivery.updateOne({ _id: claimed._id, status: "running" }, {
              $set: { status: "unknown", error: "Endpoint returned success, but delivery could not be confirmed in local storage.", leaseUntil: null, nextRunAt: null },
            }).catch(() => {});
            await IntegrationLog.create({ workspaceId: claimed.workspaceId, endpointId: claimed.endpointId, direction: "outbound", eventType: claimed.eventType, externalId: claimed.eventId, status: "unknown", message: "Endpoint accepted the event; local confirmation failed" }).catch(() => {});
            continue;
          }
          const retryable = error.retryable === true && !error.ambiguous && claimed.attempts < 3;
          const status = retryable ? "pending" : error.ambiguous ? "unknown" : "failed";
          const delaySeconds = claimed.attempts === 1 ? 5 : 30;
          await IntegrationDelivery.updateOne({ _id: claimed._id, status: "running" }, {
            $set: { status, error: error.message.slice(0, 1000), httpStatus: error.statusCode || null, leaseUntil: null, nextRunAt: retryable ? new Date(Date.now() + delaySeconds * 1000) : null },
          });
          await IntegrationLog.create({ workspaceId: claimed.workspaceId, endpointId: claimed.endpointId, direction: "outbound", eventType: claimed.eventType, externalId: claimed.eventId, status, httpStatus: error.statusCode || null, message: error.message.slice(0, 500) });
        }
      }
    } catch (error) {
      console.error("Integration worker error:", error.message);
    } finally { draining = false; }
  };

  void drain();
  setInterval(() => void drain(), 3000);
};
