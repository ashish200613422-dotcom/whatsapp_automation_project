import jwt from "jsonwebtoken";
import axios from "axios";
import mongoose from "mongoose";
import config from "../core/config.js";
import Contact from "../models/contacts.js";
import MetaAdsConnection from "../models/MetaAdsConnection.js";
import MetaLeadEvent from "../models/MetaLeadEvent.js";
import IntegrationLog from "../models/IntegrationLog.js";
import User from "../models/user.js";
import { ContactTag } from "../models/contactMetadata.js";
import WorkspaceSettings from "../models/workspaceSettings.js";
import { decryptToken, encryptToken } from "../utils/tokenEncryption.js";

const invalid = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const graph = () => `https://graph.facebook.com/${config.META_API_VERSION}`;
const marketingGraph = () => `https://graph.facebook.com/${config.META_MARKETING_API_VERSION}`;
const oauthScopes = ["pages_show_list", "pages_read_engagement", "pages_manage_metadata", "leads_retrieval", "ads_read", "ads_management"];

export const getMetaAdsConnectUrl = (workspaceId, memberId) => {
  if (!config.META_ADS_REDIRECT_URI) throw invalid("Set META_ADS_REDIRECT_URI to the public /api/ads/callback URL before connecting Meta Ads", 503);
  const state = jwt.sign({ sub: String(memberId), workspaceId: String(workspaceId), purpose: "meta_ads_oauth" }, config.JWT_SECRET, { expiresIn: "10m", audience: "loopline-meta-ads" });
  const url = new URL(`https://www.facebook.com/${config.META_API_VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({ client_id: config.META_APP_ID, redirect_uri: config.META_ADS_REDIRECT_URI, response_type: "code", scope: oauthScopes.join(","), state }).toString();
  return url.toString();
};

const subscribePage = async (page) => {
  try {
    await axios.post(`${graph()}/${encodeURIComponent(page.pageId)}/subscribed_apps`, null, { params: { subscribed_fields: "leadgen", access_token: decryptToken(page.accessTokenEncrypted) }, timeout: 15_000 });
    return true;
  } catch { return false; }
};

export const completeMetaAdsOAuth = async (code, stateToken) => {
  let state;
  try { state = jwt.verify(stateToken, config.JWT_SECRET, { audience: "loopline-meta-ads" }); }
  catch { throw invalid("Meta Ads connection state is invalid or expired", 401); }
  if (state.purpose !== "meta_ads_oauth" || !state.sub || !state.workspaceId) throw invalid("Meta Ads connection state is invalid", 401);
  const member = await User.findOne({ _id: state.sub, workspaceId: state.workspaceId, memberStatus: "active", workspaceRole: { $in: ["owner", "admin"] } }).select("_id").lean();
  if (!member) throw invalid("Workspace access changed before the Meta connection completed", 403);
  const redirectUri = config.META_ADS_REDIRECT_URI;
  if (!redirectUri) throw invalid("META_ADS_REDIRECT_URI is not configured", 503);
  try {
    const shortTokenResult = await axios.get(`${graph()}/oauth/access_token`, { params: { client_id: config.META_APP_ID, client_secret: config.META_APP_SECRET, redirect_uri: redirectUri, code }, timeout: 15_000 });
    const longTokenResult = await axios.get(`${graph()}/oauth/access_token`, { params: { grant_type: "fb_exchange_token", client_id: config.META_APP_ID, client_secret: config.META_APP_SECRET, fb_exchange_token: shortTokenResult.data.access_token }, timeout: 15_000 });
    const accessToken = longTokenResult.data.access_token || shortTokenResult.data.access_token;
    const expiresIn = Number(longTokenResult.data.expires_in || shortTokenResult.data.expires_in || 0);
    const [userResult, pagesResult, accountsResult] = await Promise.all([
      axios.get(`${graph()}/me`, { params: { fields: "id", access_token: accessToken }, timeout: 15_000 }),
      axios.get(`${graph()}/me/accounts`, { params: { fields: "id,name,access_token", limit: 100, access_token: accessToken }, timeout: 15_000 }),
      axios.get(`${marketingGraph()}/me/adaccounts`, { params: { fields: "id,name,currency,timezone_name", limit: 100, access_token: accessToken }, timeout: 15_000 }).catch(() => ({ data: { data: [] } })),
    ]);
    const pages = (pagesResult.data.data || []).filter((page) => page.id && page.access_token).map((page) => ({ pageId: String(page.id), name: String(page.name || ""), accessTokenEncrypted: encryptToken(page.access_token), leadgenSubscribed: false }));
    const adAccounts = (accountsResult.data.data || []).filter((item) => item.id).map((item) => ({ adAccountId: String(item.id), name: String(item.name || ""), currency: String(item.currency || ""), timeZone: String(item.timezone_name || "") }));
    const connection = await MetaAdsConnection.findOneAndUpdate(
      { userId: state.workspaceId },
      { $set: { metaUserId: String(userResult.data.id), accessTokenEncrypted: encryptToken(accessToken), tokenExpiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null, pages, adAccounts, active: true, lastSyncedAt: new Date() } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    for (const page of pages) page.leadgenSubscribed = await subscribePage(page);
    connection.pages = pages;
    await connection.save();
    return String(state.workspaceId);
  } catch (error) {
    const message = error.response?.data?.error?.message;
    throw invalid(message ? `Meta connection failed: ${String(message).slice(0, 240)}` : "Meta connection could not be completed", 502);
  }
};

export const getMetaAdsConnection = async (workspaceId) => MetaAdsConnection.findOne({ userId: workspaceId, active: true }).select("-accessTokenEncrypted -pages.accessTokenEncrypted").lean();

export const subscribeMetaPage = async (workspaceId, pageId) => {
  const connection = await MetaAdsConnection.findOne({ userId: workspaceId, active: true }).select("+pages.accessTokenEncrypted");
  if (!connection) throw invalid("Connect a Meta account first", 404);
  const page = connection.pages.find((item) => item.pageId === String(pageId));
  if (!page) throw invalid("Page is not connected to this workspace", 404);
  page.leadgenSubscribed = await subscribePage(page);
  await connection.save();
  if (!page.leadgenSubscribed) throw invalid("Meta could not subscribe this Page to leadgen; check Page tasks and app permissions", 502);
  return { pageId: page.pageId, leadgenSubscribed: true };
};

export const updateMetaLeadRules = async (workspaceId, input = {}) => {
  const connection = await MetaAdsConnection.findOne({ userId: workspaceId, active: true });
  if (!connection) throw invalid("Connect a Meta account first", 404);
  const tags = [...new Set((Array.isArray(input.tagNames) ? input.tagNames : []).map((value) => String(value).trim()).filter(Boolean))];
  if (tags.length > 20 || tags.some((tag) => tag.length > 50)) throw invalid("Choose up to 20 valid lead tags");
  const existingTags = await ContactTag.find({ userId: workspaceId, name: { $in: tags } }).select("name").lean();
  if (existingTags.length !== tags.length) throw invalid("Lead tags must already exist in this workspace");
  const groupId = input.routingGroupId ? String(input.routingGroupId) : null;
  if (groupId) {
    const settings = await WorkspaceSettings.findOne({ workspaceId }).select("groups").lean();
    if (!settings?.groups?.some((group) => String(group._id) === groupId)) throw invalid("Select a routing group in this workspace");
  }
  connection.leadTagNames = tags;
  connection.leadRoutingGroupId = groupId;
  await connection.save();
  return { tagNames: connection.leadTagNames, routingGroupId: connection.leadRoutingGroupId };
};

export const disconnectMetaAds = async (workspaceId) => {
  const connection = await MetaAdsConnection.findOne({ userId: workspaceId, active: true }).select("+pages.accessTokenEncrypted");
  if (!connection) return false;
  await Promise.all(connection.pages.map(async (page) => {
    try { await axios.delete(`${graph()}/${encodeURIComponent(page.pageId)}/subscribed_apps`, { params: { subscribed_fields: "leadgen", access_token: decryptToken(page.accessTokenEncrypted) }, timeout: 10_000 }); } catch { /* The Page can be unlinked in Meta after Loopline disconnects. */ }
  }));
  await MetaAdsConnection.deleteOne({ _id: connection._id, userId: workspaceId });
  return true;
};

const fieldValue = (fields, ...names) => {
  const item = fields.find((field) => names.includes(String(field.name || "").toLowerCase()));
  return Array.isArray(item?.values) ? String(item.values[0] || "").trim() : "";
};

const fetchMetaLead = async (page, leadId) => {
  const response = await axios.get(`${graph()}/${encodeURIComponent(leadId)}`, { params: { fields: "id,created_time,field_data,ad_id,form_id", access_token: decryptToken(page.accessTokenEncrypted) }, timeout: 15_000 });
  return response.data;
};

const fetchMetaAdAttribution = async (page, adId) => {
  if (!adId) return null;
  try {
    const response = await axios.get(`${graph()}/${encodeURIComponent(adId)}`, { params: { fields: "id,name,campaign{id,name}", access_token: decryptToken(page.accessTokenEncrypted) }, timeout: 15_000 });
    return response.data;
  } catch { return null; }
};

export const processMetaLeadWebhook = async (body) => {
  if (body?.object !== "page") return 0;
  let processed = 0;
  for (const entry of body.entry || []) for (const change of entry.changes || []) {
    if (change.field !== "leadgen") continue;
    const value = change.value || {};
    const pageId = String(value.page_id || entry.id || "");
    const leadId = String(value.leadgen_id || "");
    if (!pageId || !leadId) continue;
    const connections = await MetaAdsConnection.find({ active: true, pages: { $elemMatch: { pageId } } }).select("userId leadTagNames leadRoutingGroupId +pages.accessTokenEncrypted pages.pageId pages.name");
    if (!connections.length) continue;
    const page = connections[0].pages.find((item) => item.pageId === pageId);
    if (!page) continue;
    const lead = await fetchMetaLead(page, leadId);
    const ad = await fetchMetaAdAttribution(page, String(lead.ad_id || value.ad_id || ""));
    const adId = String(lead.ad_id || value.ad_id || "");
    const adName = String(lead.ad_name || ad?.name || "");
    const campaignId = String(lead.campaign_id || ad?.campaign?.id || "");
    const campaignName = String(lead.campaign_name || ad?.campaign?.name || "");
    const adSetId = String(lead.adset_id || value.adgroup_id || "");
    const fields = Array.isArray(lead.field_data) ? lead.field_data : [];
    const phone = fieldValue(fields, "phone_number", "phone", "mobile_phone").replace(/\D/g, "");
    const email = fieldValue(fields, "email").toLowerCase();
    const name = fieldValue(fields, "full_name", "name") || [fieldValue(fields, "first_name"), fieldValue(fields, "last_name")].filter(Boolean).join(" ");
    for (const connection of connections) {
      const existing = await MetaLeadEvent.findOne({ userId: connection.userId, externalLeadId: leadId }).select("_id").lean();
      if (existing) continue;
      let contact = phone ? await Contact.findOne({ userId: connection.userId, phone }) : null;
    if (!contact && email) contact = await Contact.findOne({ userId: connection.userId, email });
    if (!contact && phone && phone.length >= 8 && phone.length <= 15) {
      try { contact = await Contact.create({ userId: connection.userId, phone, email, name, source: "meta_lead", optedIn: false, optedOut: false, tags: connection.leadTagNames, adAttribution: { source: "meta_lead_ad", pageId, leadId, formId: String(lead.form_id || value.form_id || ""), adId, adName, campaignId, campaignName, routingGroupId: connection.leadRoutingGroupId ? String(connection.leadRoutingGroupId) : null } }); }
      catch (error) { if (error.code !== 11000) throw error; contact = await Contact.findOne({ userId: connection.userId, phone }); }
    }
    if (contact) {
      await Contact.updateOne({ _id: contact._id, userId: connection.userId }, {
        $addToSet: { tags: { $each: connection.leadTagNames || [] } },
        $set: { adAttribution: { source: "meta_lead_ad", pageId, leadId, formId: String(lead.form_id || value.form_id || ""), adId, adName, campaignId, campaignName, routingGroupId: connection.leadRoutingGroupId ? String(connection.leadRoutingGroupId) : null } },
      });
    }
    try {
      const metaCreatedAt = lead.created_time ? new Date(lead.created_time) : new Date();
      await MetaLeadEvent.create({ userId: connection.userId, contactId: contact?._id || null, pageId, externalLeadId: leadId, formId: String(lead.form_id || value.form_id || ""), adId, adName, adSetId, campaignId, campaignName, createdAtMeta: Number.isNaN(metaCreatedAt.getTime()) ? new Date() : metaCreatedAt, linked: Boolean(contact) });
    } catch (error) { if (error.code !== 11000) throw error; }
    await IntegrationLog.create({ workspaceId: connection.userId, direction: "inbound", eventType: "meta.lead", externalId: leadId, status: "accepted", message: contact ? "Meta lead linked to contact and applied lead routing rules" : "Meta lead recorded without a phone-linked contact" });
    processed += 1;
    }
  }
  return processed;
};

export const recordClickToWhatsAppLead = async ({ userId, contactId, message }) => {
  const referral = message?.referral;
  if (!referral || !message?.id || !contactId) return false;
  if (!["ad", "ad_referral"].includes(String(referral.source_type || "").toLowerCase())) return false;
  const existing = await MetaLeadEvent.findOne({ userId, externalLeadId: `ctwa:${message.id}` }).select("_id").lean();
  if (existing) return false;
  const connection = await MetaAdsConnection.findOne({ userId, active: true }).select("leadTagNames leadRoutingGroupId").lean();
  const attribution = {
    source: "click_to_whatsapp",
    sourceType: String(referral.source_type || "ad"),
    sourceId: String(referral.source_id || ""),
    clickId: String(referral.ctwa_clid || ""),
    headline: String(referral.headline || "").slice(0, 200),
    body: String(referral.body || "").slice(0, 500),
    routingGroupId: connection?.leadRoutingGroupId ? String(connection.leadRoutingGroupId) : null,
  };
  await Contact.updateOne({ _id: contactId, userId }, {
    $set: { adAttribution: attribution },
    ...(connection?.leadTagNames?.length ? { $addToSet: { tags: { $each: connection.leadTagNames } } } : {}),
  });
  try {
    const occurredAt = message.timestamp ? new Date(Number(message.timestamp) * 1000) : new Date();
    await MetaLeadEvent.create({ userId, contactId, pageId: "whatsapp", externalLeadId: `ctwa:${message.id}`, adId: attribution.sourceId, adName: attribution.headline, createdAtMeta: Number.isNaN(occurredAt.getTime()) ? new Date() : occurredAt, linked: true });
  } catch (error) { if (error.code !== 11000) throw error; }
  await IntegrationLog.create({ workspaceId: userId, direction: "inbound", eventType: "meta.click_to_whatsapp", externalId: message.id, status: "accepted", message: "Click-to-WhatsApp referral linked to the contact and lead routing rules" });
  return true;
};

export const getMetaLeadReports = async (workspaceId, query = {}) => {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 50);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw invalid("page must be positive and limit must be between 1 and 100");
  const from = query.from ? new Date(query.from) : new Date(Date.now() - 29 * 86_400_000);
  const to = query.to ? new Date(query.to) : new Date();
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to || to - from > 366 * 86_400_000) throw invalid("Choose a valid date range up to one year");
  const filter = { userId: workspaceId, createdAtMeta: { $gte: from, $lte: to } };
  const connection = await MetaAdsConnection.findOne({ userId: workspaceId, active: true }).select("+accessTokenEncrypted adAccounts").lean();
  const [leadGroups, total, leads] = await Promise.all([
    MetaLeadEvent.aggregate([{ $match: { ...filter, userId: new mongoose.Types.ObjectId(String(workspaceId)) } }, { $group: { _id: { campaignId: "$campaignId", campaignName: "$campaignName", adId: "$adId", adName: "$adName" }, leads: { $sum: 1 } } }]),
    MetaLeadEvent.countDocuments(filter),
    MetaLeadEvent.find(filter).sort({ createdAtMeta: -1 }).skip((page - 1) * limit).limit(limit).lean(),
  ]);
  const insights = [];
  let insightsError = "";
  let insightsAvailable = false;
  if (connection?.accessTokenEncrypted) {
    for (const account of (connection.adAccounts || []).slice(0, 20)) {
      try {
        let response = await axios.get(`${marketingGraph()}/${encodeURIComponent(account.adAccountId)}/insights`, { params: { level: "ad", fields: "ad_id,ad_name,campaign_id,campaign_name,spend", time_range: JSON.stringify({ since: from.toISOString().slice(0, 10), until: to.toISOString().slice(0, 10) }), limit: 500, access_token: decryptToken(connection.accessTokenEncrypted) }, timeout: 20_000 });
        insightsAvailable = true;
        for (let page = 0; response && page < 5; page += 1) {
          for (const row of response.data.data || []) insights.push({ ...row, currency: account.currency || "Unspecified" });
          response = response.data.paging?.next ? await axios.get(response.data.paging.next, { timeout: 20_000 }) : null;
        }
      } catch (error) { insightsError ||= String(error.response?.data?.error?.message || "Meta did not return ad spend for this account").slice(0, 250); }
    }
  }
  const keyFor = (campaignId, adId) => `${campaignId || ""}:${adId || ""}`;
  const merged = new Map();
  for (const group of leadGroups) merged.set(keyFor(group._id.campaignId, group._id.adId), { campaignId: group._id.campaignId, campaignName: group._id.campaignName, adId: group._id.adId, adName: group._id.adName, leads: group.leads, spend: null, currency: "" });
  for (const item of insights) {
    const key = keyFor(item.campaign_id, item.ad_id);
    const row = merged.get(key) || { campaignId: item.campaign_id, campaignName: item.campaign_name, adId: item.ad_id, adName: item.ad_name, leads: 0 };
    row.spend = Number(item.spend || 0); row.currency = item.currency;
    merged.set(key, row);
  }
  const reportRows = [...merged.values()].sort((a, b) => b.leads - a.leads || (b.spend || 0) - (a.spend || 0));
  const spendByCurrency = {};
  const leadsByCurrency = {};
  for (const row of reportRows) if (row.spend !== null) {
    spendByCurrency[row.currency] = (spendByCurrency[row.currency] || 0) + row.spend;
    leadsByCurrency[row.currency] = (leadsByCurrency[row.currency] || 0) + row.leads;
  }
  const costPerLead = Object.fromEntries(Object.entries(spendByCurrency).map(([currency, spend]) => [currency, leadsByCurrency[currency] ? spend / leadsByCurrency[currency] : null]));
  return { rows: leads, adPerformance: reportRows, summary: { leads: total, spendByCurrency, costPerLead, spendAvailable: insightsAvailable, spendUnavailableReason: insightsError || (!connection?.adAccounts?.length ? "Connect an ad account with ads_read access to load spend" : "") }, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export const mapMetaError = (error) => {
  const detail = error.response?.data?.error?.message;
  return invalid(detail ? String(detail).slice(0, 300) : error.message || "Meta Ads request failed", error.response?.status || 502);
};
