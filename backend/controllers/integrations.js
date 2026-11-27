import Contact from "../models/contacts.js";
import IntegrationEndpoint from "../models/IntegrationEndpoint.js";
import { recordCampaignConversion } from "../services/campaignEvents.js";
import { recordContactCommerceEvent } from "../services/contactCommerce.js";
import { createShopifyStore, deleteShopifyStore, listShopifyStores, receiveShopifyOrderWebhook, updateShopifyStore } from "../services/shopify.js";
import {
  createIntegrationEndpoint,
  createWorkspaceApiKey,
  deleteIntegrationEndpoint,
  enqueueIntegrationEvent,
  enqueueTestIntegrationDelivery,
  getIntegrationLogs,
  listIntegrationEndpoints,
  listWorkspaceApiKeys,
  revokeWorkspaceApiKey,
  updateIntegrationEndpoint,
  writeIntegrationLog,
} from "../services/integrations.js";

export const listEndpoints = async (req, res, next) => {
  try { return res.json({ success: true, endpoints: await listIntegrationEndpoints(req.user.id) }); }
  catch (error) { return next(error); }
};
export const createEndpoint = async (req, res, next) => {
  try { return res.status(201).json({ success: true, endpoint: await createIntegrationEndpoint(req.user.id, req.body) }); }
  catch (error) { return next(error); }
};
export const updateEndpoint = async (req, res, next) => {
  try {
    const endpoint = await updateIntegrationEndpoint(req.user.id, req.params.endpointId, req.body);
    return endpoint ? res.json({ success: true, endpoint }) : res.status(404).json({ success: false, message: "Integration endpoint not found" });
  } catch (error) { return next(error); }
};
export const removeEndpoint = async (req, res, next) => {
  try { return await deleteIntegrationEndpoint(req.user.id, req.params.endpointId) ? res.json({ success: true }) : res.status(404).json({ success: false, message: "Integration endpoint not found" }); }
  catch (error) { return next(error); }
};
export const testEndpoint = async (req, res, next) => {
  try {
    const endpoint = await IntegrationEndpoint.findOne({ _id: req.params.endpointId, userId: req.user.id, active: true }).select("events").lean();
    if (!endpoint) return res.status(404).json({ success: false, message: "Integration endpoint not found" });
    if (!endpoint.events.length) return res.status(400).json({ success: false, message: "Subscribe the endpoint to an event before testing" });
    await enqueueTestIntegrationDelivery(req.user.id, endpoint, { occurredAt: new Date().toISOString() });
    return res.status(202).json({ success: true, message: "Test delivery queued" });
  } catch (error) { return next(error); }
};
export const listApiKeys = async (req, res, next) => {
  try { return res.json({ success: true, keys: await listWorkspaceApiKeys(req.user.id) }); }
  catch (error) { return next(error); }
};
export const createApiKey = async (req, res, next) => {
  try { return res.status(201).json({ success: true, ...await createWorkspaceApiKey({ workspaceId: req.user.id, createdBy: req.user.memberId, ...req.body }) }); }
  catch (error) { return next(error); }
};
export const revokeApiKey = async (req, res, next) => {
  try { return await revokeWorkspaceApiKey(req.user.id, req.params.keyId) ? res.json({ success: true }) : res.status(404).json({ success: false, message: "API key not found or already revoked" }); }
  catch (error) { return next(error); }
};
export const listLogs = async (req, res, next) => {
  try { return res.json({ success: true, ...await getIntegrationLogs(req.user.id, req.query) }); }
  catch (error) { return next(error); }
};

export const listStores = async (req, res, next) => {
  try { return res.json({ success: true, stores: await listShopifyStores(req.user.id) }); }
  catch (error) { return next(error); }
};
export const createStore = async (req, res, next) => {
  try { return res.status(201).json({ success: true, store: await createShopifyStore({ workspaceId: req.user.id, memberId: req.user.memberId, ...req.body }) }); }
  catch (error) { return next(error); }
};
export const patchStore = async (req, res, next) => {
  try {
    const store = await updateShopifyStore(req.user.id, req.params.storeId, req.body);
    return store ? res.json({ success: true, store }) : res.status(404).json({ success: false, message: "Shopify store connection not found" });
  } catch (error) { return next(error); }
};
export const removeStore = async (req, res, next) => {
  try { return await deleteShopifyStore(req.user.id, req.params.storeId) ? res.json({ success: true }) : res.status(404).json({ success: false, message: "Shopify store connection not found" }); }
  catch (error) { return next(error); }
};
export const shopifyOrderWebhook = async (req, res, next) => {
  try {
    const result = await receiveShopifyOrderWebhook({ storeId: req.params.storeId, shopDomain: req.headers["x-shopify-shop-domain"], topic: req.headers["x-shopify-topic"], signature: req.headers["x-shopify-hmac-sha256"], rawBody: req.rawBody, body: req.body });
    return res.status(200).json({ success: true, ...result });
  } catch (error) { return next(error); }
};

const logApiResult = async ({ workspaceId, keyId, eventType, externalId, status, message }) => writeIntegrationLog({ workspaceId, apiKeyId: keyId, direction: "inbound", eventType, externalId, status, message });

export const ingestCommerceEvent = async (req, res, next) => {
  const { workspaceId, keyId } = req.integration;
  const eventType = req.body?.type === "order" ? "contact.order" : "contact.payment";
  const externalId = String(req.body?.externalId || "");
  try {
    const phone = String(req.body?.phone || "").replace(/\D/g, "");
    const contact = await Contact.findOne({ userId: workspaceId, phone }).select("_id").lean();
    if (!contact) throw Object.assign(new Error("Contact not found for this workspace"), { statusCode: 404 });
    const result = await recordContactCommerceEvent(workspaceId, contact._id, req.body);
    await logApiResult({ workspaceId, keyId, eventType, externalId, status: "accepted", message: result.duplicate ? "Duplicate event accepted idempotently" : "Event accepted" });
    return res.status(result.duplicate ? 200 : 201).json({ success: true, ...result });
  } catch (error) {
    await logApiResult({ workspaceId, keyId, eventType, externalId, status: "failed", message: error.message }).catch(() => {});
    return next(error);
  }
};

export const ingestCampaignConversion = async (req, res, next) => {
  const { workspaceId, keyId } = req.integration;
  const eventType = "campaign.conversion";
  const externalId = String(req.body?.eventId || "");
  try {
    const result = await recordCampaignConversion(workspaceId, req.body?.campaignId, req.body || {});
    await logApiResult({ workspaceId, keyId, eventType, externalId, status: "accepted", message: result.duplicate ? "Duplicate conversion accepted idempotently" : "Conversion accepted" });
    return res.status(result.duplicate ? 200 : 201).json({ success: true, ...result });
  } catch (error) {
    await logApiResult({ workspaceId, keyId, eventType, externalId, status: "failed", message: error.message }).catch(() => {});
    return next(error);
  }
};
