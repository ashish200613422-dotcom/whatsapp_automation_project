import crypto from "node:crypto";
import IntegrationDelivery from "../models/IntegrationDelivery.js";
import IntegrationEndpoint from "../models/IntegrationEndpoint.js";
import IntegrationLog from "../models/IntegrationLog.js";
import WorkspaceApiKey from "../models/WorkspaceApiKey.js";
import { encryptToken } from "../utils/tokenEncryption.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const supportedEvents = ["contact.order", "contact.payment", "campaign.conversion", "commerce.cart_abandoned"];
const validateEndpointUrl = (value) => {
  let url;
  try { url = new URL(value); } catch { throw invalid("Enter a valid HTTPS webhook URL"); }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443") || !host.includes(".") || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    throw invalid("Webhook endpoints must use public HTTPS on port 443");
  }
  return url.toString();
};

export const listIntegrationEndpoints = (workspaceId) => IntegrationEndpoint.find({ userId: workspaceId }).sort({ createdAt: -1 });

export const createIntegrationEndpoint = async (workspaceId, input = {}) => {
  const name = String(input.name || "").trim();
  if (!name || name.length > 80) throw invalid("Endpoint name must be between 1 and 80 characters");
  const url = validateEndpointUrl(input.url);
  const secret = String(input.signingSecret || "");
  if (secret.length < 16 || secret.length > 256) throw invalid("Signing secret must contain 16 to 256 characters");
  const events = [...new Set(Array.isArray(input.events) ? input.events : [])];
  if (!events.length || events.some((event) => !supportedEvents.includes(event))) throw invalid("Select one or more supported integration events");
  const timeoutSeconds = Number(input.timeoutSeconds ?? 15);
  if (!Number.isInteger(timeoutSeconds) || timeoutSeconds < 1 || timeoutSeconds > 120) throw invalid("Timeout must be between 1 and 120 seconds");
  try {
    return await IntegrationEndpoint.create({ userId: workspaceId, name, url, events, timeoutSeconds, signingSecretEncrypted: encryptToken(secret) });
  } catch (error) {
    if (error.code === 11000) throw invalid("An endpoint with this name already exists", 409);
    throw error;
  }
};

export const updateIntegrationEndpoint = async (workspaceId, endpointId, input = {}) => {
  const endpoint = await IntegrationEndpoint.findOne({ _id: endpointId, userId: workspaceId }).select("+signingSecretEncrypted");
  if (!endpoint) return null;
  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (!name || name.length > 80) throw invalid("Endpoint name must be between 1 and 80 characters");
    endpoint.name = name;
  }
  if (input.url !== undefined) endpoint.url = validateEndpointUrl(input.url);
  if (input.events !== undefined) {
    const events = [...new Set(Array.isArray(input.events) ? input.events : [])];
    if (!events.length || events.some((event) => !supportedEvents.includes(event))) throw invalid("Select one or more supported integration events");
    endpoint.events = events;
  }
  if (input.timeoutSeconds !== undefined) {
    const timeout = Number(input.timeoutSeconds);
    if (!Number.isInteger(timeout) || timeout < 1 || timeout > 120) throw invalid("Timeout must be between 1 and 120 seconds");
    endpoint.timeoutSeconds = timeout;
  }
  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") throw invalid("active must be a boolean");
    endpoint.active = input.active;
  }
  if (input.signingSecret) {
    if (typeof input.signingSecret !== "string" || input.signingSecret.length < 16 || input.signingSecret.length > 256) throw invalid("Signing secret must contain 16 to 256 characters");
    endpoint.signingSecretEncrypted = encryptToken(input.signingSecret);
  }
  try { return await endpoint.save(); }
  catch (error) { if (error.code === 11000) throw invalid("An endpoint with this name already exists", 409); throw error; }
};

export const deleteIntegrationEndpoint = async (workspaceId, endpointId) => {
  const endpoint = await IntegrationEndpoint.findOneAndDelete({ _id: endpointId, userId: workspaceId });
  if (!endpoint) return false;
  await IntegrationDelivery.updateMany({ workspaceId, endpointId, status: { $in: ["pending", "running"] } }, { $set: { status: "failed", error: "Endpoint was removed", leaseUntil: null } });
  return true;
};

export const createWorkspaceApiKey = async ({ workspaceId, createdBy, name, scopes, expiresAt }) => {
  const cleanName = String(name || "").trim();
  if (!cleanName || cleanName.length > 80) throw invalid("API key name must be between 1 and 80 characters");
  const allowedScopes = [...new Set(Array.isArray(scopes) ? scopes : [])];
  if (!allowedScopes.length || allowedScopes.some((scope) => scope !== "events:write")) throw invalid("Choose the supported events:write scope");
  const expiry = expiresAt ? new Date(expiresAt) : null;
  if (expiresAt && (Number.isNaN(expiry.getTime()) || expiry <= new Date() || expiry > new Date(Date.now() + 3650 * 86_400_000))) throw invalid("Expiry must be in the future and within ten years");
  const token = `llk_live_${crypto.randomBytes(32).toString("base64url")}`;
  const prefix = token.slice(0, 16);
  const key = await WorkspaceApiKey.create({ workspaceId, createdBy, name: cleanName, prefix, tokenHash: crypto.createHash("sha256").update(token).digest("hex"), scopes: allowedScopes, expiresAt: expiry });
  await IntegrationLog.create({ workspaceId, apiKeyId: key._id, direction: "configuration", status: "created", message: `API key '${cleanName}' created` });
  return { key: { _id: key._id, name: key.name, prefix: key.prefix, scopes: key.scopes, expiresAt: key.expiresAt, createdAt: key.createdAt }, secret: token };
};

export const listWorkspaceApiKeys = (workspaceId) => WorkspaceApiKey.find({ workspaceId }).sort({ createdAt: -1 }).select("name prefix scopes expiresAt lastUsedAt revokedAt createdAt").lean();

export const revokeWorkspaceApiKey = async (workspaceId, keyId) => {
  const key = await WorkspaceApiKey.findOneAndUpdate({ _id: keyId, workspaceId, revokedAt: null }, { $set: { revokedAt: new Date() } }, { new: true });
  if (!key) return false;
  await IntegrationLog.create({ workspaceId, apiKeyId: key._id, direction: "configuration", status: "revoked", message: `API key '${key.name}' revoked` });
  return true;
};

export const getIntegrationLogs = async (workspaceId, { page = 1, limit = 50 } = {}) => {
  const pageNumber = Number(page);
  const pageSize = Number(limit);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw invalid("page must be positive and limit must be between 1 and 100");
  const filter = { workspaceId };
  const [logs, total] = await Promise.all([
    IntegrationLog.find(filter).sort({ createdAt: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    IntegrationLog.countDocuments(filter),
  ]);
  return { logs, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } };
};

export const writeIntegrationLog = (data) => IntegrationLog.create(data);

export const enqueueTestIntegrationDelivery = async (workspaceId, endpoint, payload) => {
  const eventId = `test:${crypto.randomUUID()}`;
  return IntegrationDelivery.create({ workspaceId, endpointId: endpoint._id, eventType: endpoint.events[0], eventId, payload: { event: endpoint.events[0], test: true, ...payload }, status: "pending" });
};

export const enqueueIntegrationEvent = async (workspaceId, eventType, eventId, payload) => {
  if (!supportedEvents.includes(eventType) || !eventId) return;
  const endpoints = await IntegrationEndpoint.find({ userId: workspaceId, active: true, events: eventType }).select("_id").lean();
  await Promise.all(endpoints.map(async (endpoint) => {
    const idempotentEventId = `${eventType}:${eventId}`;
    try {
      await IntegrationDelivery.create({ workspaceId, endpointId: endpoint._id, eventType, eventId: idempotentEventId, payload, status: "pending" });
    } catch (error) { if (error.code !== 11000) throw error; }
  }));
};
