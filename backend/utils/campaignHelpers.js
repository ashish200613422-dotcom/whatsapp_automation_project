export const calculateCampaignStats = (recipients) => {

    const stats = {
        total: recipients.length,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        unknown: 0,
        replied: 0,
        replyCount: 0,
        clicked: 0,
        clickCount: 0
    };

    recipients.forEach((recipient) => {

        if (["sent", "delivered", "read"].includes(recipient.status)) stats.sent++;
        if (["delivered", "read"].includes(recipient.status)) stats.delivered++;
        if (recipient.status === "read") stats.read++;

        if (recipient.status === "failed") {
            stats.failed++;
        }
        if (recipient.status === "unknown") stats.unknown++;
        if (recipient.replyCount > 0) stats.replied++;
        stats.replyCount += Number(recipient.replyCount || 0);
        if (recipient.clickedAt) stats.clicked++;
        stats.clickCount += (recipient.trackedLinks || []).reduce((total, link) => total + Number(link.clickCount || 0), 0);

    });

    return stats;

};
