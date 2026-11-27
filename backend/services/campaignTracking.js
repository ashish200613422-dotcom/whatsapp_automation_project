import Campaign from "../models/Campaign.js";
import { processWorkflowEvent } from "./workflowEngine.js";

export const recordTrackedCampaignClick = async (token) => {
  const campaign = await Campaign.findOne({ "recipients.trackedLinks.token": token }, { userId: 1, phoneNumberId: 1, "recipients.$": 1 }).lean();
  if (!campaign) return null;
  const recipient = campaign.recipients?.[0];
  const link = recipient?.trackedLinks?.find((item) => item.token === token);
  if (!link) return null;
  const clickedAt = new Date();
  const tokenFilter = { _id: campaign._id, "recipients.trackedLinks.token": token };
  const arrayFilters = [{ "recipient.trackedLinks.token": token }, { "link.token": token }];

  if (!recipient.clickedAt) {
    const firstClick = await Campaign.updateOne(
      { ...tokenFilter, recipients: { $elemMatch: { clickedAt: null, trackedLinks: { $elemMatch: { token } } } } },
      { $inc: { "recipients.$[recipient].trackedLinks.$[link].clickCount": 1, "stats.clicked": 1, "stats.clickCount": 1 }, $min: { "recipients.$[recipient].trackedLinks.$[link].clickedAt": clickedAt, "recipients.$[recipient].clickedAt": clickedAt } },
      { arrayFilters }
    );
    if (!firstClick.modifiedCount) {
      await Campaign.updateOne(tokenFilter, { $inc: { "recipients.$[recipient].trackedLinks.$[link].clickCount": 1, "stats.clickCount": 1 }, $min: { "recipients.$[recipient].trackedLinks.$[link].clickedAt": clickedAt } }, { arrayFilters });
    }
  } else {
    await Campaign.updateOne(tokenFilter, { $inc: { "recipients.$[recipient].trackedLinks.$[link].clickCount": 1, "stats.clickCount": 1 }, $min: { "recipients.$[recipient].trackedLinks.$[link].clickedAt": clickedAt } }, { arrayFilters });
  }

  await processWorkflowEvent({
    userId: campaign.userId,
    phoneNumberId: campaign.phoneNumberId,
    customerNumber: recipient.phone,
    eventType: "campaign_clicked",
    eventId: token,
    messageText: "clicked",
    eventData: { campaignId: campaign._id, buttonIndex: link.buttonIndex },
  });

  return link.targetUrl;
};
