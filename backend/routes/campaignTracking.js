import express from "express";
import { recordTrackedCampaignClick } from "../services/campaignTracking.js";

const router = express.Router();

router.get("/:token", async (req, res, next) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.token)) return res.status(404).send("Link not found");
    const targetUrl = await recordTrackedCampaignClick(req.params.token);
    if (!targetUrl) return res.status(404).send("Link not found");
    res.set("Cache-Control", "no-store, private");
    return res.redirect(302, targetUrl);
  } catch (error) {
    return next(error);
  }
});

export default router;
