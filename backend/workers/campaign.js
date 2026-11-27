import Campaign from "../models/Campaign.js";
import { executeCampaignService } from "../services/campaign.js";
import { getWhatsAppAccessToken } from "../services/whatsappAccount.js";

let workerStarted = false;
let draining = false;

export const startCampaignWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  console.log("Campaign worker started");

  const drain = async () => {
    if (draining) return;
    draining = true;
    try {
      const now = new Date();
      const dueCampaigns = await Campaign.find({
        $or: [
          { status: "scheduled", scheduledAt: { $lte: now } },
          { status: "running", $or: [{ workerLeaseUntil: null }, { workerLeaseUntil: { $lte: now } }] },
        ],
      }).sort({ scheduledAt: 1, createdAt: 1 }).limit(5).select("_id status scheduledAt").lean();

      for (const candidate of dueCampaigns) {
        const claimFilter = candidate.status === "scheduled"
          ? { _id: candidate._id, status: "scheduled", scheduledAt: { $lte: now } }
          : { _id: candidate._id, status: "running", $or: [{ workerLeaseUntil: null }, { workerLeaseUntil: { $lte: now } }] };
        const claimed = await Campaign.findOneAndUpdate(
          claimFilter,
          { $set: { status: "running", workerLeaseUntil: new Date(Date.now() + 10 * 60 * 1000) } },
          { new: true }
        );
        if (!claimed) continue;

        try {
          const accessToken = await getWhatsAppAccessToken(claimed.userId, claimed.phoneNumberId);
          await executeCampaignService(claimed._id.toString(), accessToken, { recoverInterrupted: candidate.status === "running" });
        } catch (error) {
          console.error(JSON.stringify({ level: "error", event: "campaign_worker_failed", campaignId: claimed._id.toString(), message: error.message }));
          await Campaign.updateOne({ _id: claimed._id, status: "running" }, { $set: { status: "failed", workerLeaseUntil: null } });
        }
      }
    } catch (error) {
      console.error(JSON.stringify({ level: "error", event: "campaign_worker_poll_failed", message: error.message }));
    } finally {
      draining = false;
    }
  };

  void drain();
  setInterval(() => void drain(), 5000);
};
