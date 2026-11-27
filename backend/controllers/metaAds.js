import config from "../core/config.js";
import { verifyMetaSignature } from "../utils/verifyMetaSignature.js";
import {
  completeMetaAdsOAuth,
  disconnectMetaAds,
  getMetaAdsConnectUrl,
  getMetaAdsConnection,
  getMetaLeadReports,
  processMetaLeadWebhook,
  subscribeMetaPage,
  updateMetaLeadRules,
} from "../services/metaAds.js";

export const startMetaAdsOAuth = (req, res, next) => {
  try { return res.redirect(getMetaAdsConnectUrl(req.user.id, req.user.memberId)); }
  catch (error) { return next(error); }
};
export const finishMetaAdsOAuth = async (req, res) => {
  try {
    if (req.query.error) throw Object.assign(new Error("Meta authorization was cancelled or denied"), { statusCode: 400 });
    await completeMetaAdsOAuth(String(req.query.code || ""), String(req.query.state || ""));
    return res.redirect(`${config.frontendUrl.replace(/\/$/, "")}/ads?metaAds=connected`);
  } catch (error) {
    const message = encodeURIComponent(error.message || "Meta connection failed");
    return res.redirect(`${config.frontendUrl.replace(/\/$/, "")}/ads?metaAdsError=${message}`);
  }
};
export const getMetaAdsStatus = async (req, res, next) => {
  try { return res.json({ success: true, connection: await getMetaAdsConnection(req.user.id) }); }
  catch (error) { return next(error); }
};
export const postMetaPageSubscription = async (req, res, next) => {
  try { return res.json({ success: true, page: await subscribeMetaPage(req.user.id, req.params.pageId) }); }
  catch (error) { return next(error); }
};
export const saveMetaLeadRules = async (req, res, next) => {
  try { return res.json({ success: true, rules: await updateMetaLeadRules(req.user.id, req.body) }); }
  catch (error) { return next(error); }
};
export const removeMetaAdsConnection = async (req, res, next) => {
  try { return await disconnectMetaAds(req.user.id) ? res.json({ success: true }) : res.status(404).json({ success: false, message: "Meta Ads connection not found" }); }
  catch (error) { return next(error); }
};
export const getMetaLeadReport = async (req, res, next) => {
  try { return res.json({ success: true, ...await getMetaLeadReports(req.user.id, req.query) }); }
  catch (error) { return next(error); }
};
export const verifyMetaAdsWebhook = (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && config.webhookVerifyToken && token === config.webhookVerifyToken) return res.status(200).send(challenge);
  return res.sendStatus(403);
};
export const receiveMetaAdsWebhook = async (req, res, next) => {
  if (!verifyMetaSignature(req)) return res.sendStatus(401);
  if (req.body?.object !== "page") return res.sendStatus(404);
  try { await processMetaLeadWebhook(req.body); return res.sendStatus(200); }
  catch (error) { return next(error); }
};
