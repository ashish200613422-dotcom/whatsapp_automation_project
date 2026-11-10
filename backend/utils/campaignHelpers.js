export const calculateCampaignStats = (recipients) => {

    const stats = {
        total: recipients.length,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0
    };

    recipients.forEach((recipient) => {

        if (recipient.status === "sent") {
            stats.sent++;
        }

        if (recipient.status === "delivered") {
            stats.delivered++;
        }

        if (recipient.status === "read") {
            stats.read++;
        }

        if (recipient.status === "failed") {
            stats.failed++;
        }

    });

    return stats;

};