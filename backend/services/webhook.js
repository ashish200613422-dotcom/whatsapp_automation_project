export const processWebhookEvent = async (body) => {

    const entries = body.entry || [];

    for (const entry of entries) {

        const changes = entry.changes || [];

        for (const change of changes) {

            const value = change.value;


            // =========================
            // Incoming Messages
            // =========================

            if (value.messages) {

                for (const message of value.messages) {

                    console.log("New WhatsApp Message");

                    console.log({
                        from: message.from,
                        messageId: message.id,
                        type: message.type,
                        timestamp: message.timestamp
                    });


                    if (message.type === "text") {

                        console.log(
                            "Message:",
                            message.text.body
                        );

                    }

                }

            }


            // =========================
            // Message Status Updates
            // =========================

            if (value.statuses) {

                for (const status of value.statuses) {

                    console.log("Message Status Update");

                    console.log({
                        messageId: status.id,
                        status: status.status,
                        recipientId: status.recipient_id,
                        timestamp: status.timestamp
                    });

                }

            }


            // =========================
            // Contact Information
            // =========================

            if (value.contacts) {

                console.log(
                    "Contact Information:",
                    value.contacts
                );

            }

        }

    }

};