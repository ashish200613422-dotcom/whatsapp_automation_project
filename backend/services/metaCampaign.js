import axios from "axios";
import config from "../core/config.js";


const GRAPH_API = `https://graph.facebook.com/${config.META_GRAPH_VERSION || "v26.0"}`;


// ========================================
// SEND WHATSAPP TEMPLATE MESSAGE
// ========================================

export const sendCampaignMessage = async ({
    phoneNumberId,
    accessToken,
    phone,
    templateName,
    language,
    components
}) => {

    try {

        const response = await axios.post(
            `${GRAPH_API}/${phoneNumberId}/messages`,

            {
                messaging_product: "whatsapp",

                recipient_type: "individual",

                to: phone,

                type: "template",

                template: {
                    name: templateName,

                    language: {
                        code: language
                    },

                    ...(components?.length
                        ? { components }
                        : {})
                }
            },

            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json"
                }
            }
        );

        return {
            success: true,

            messageId:
                response.data.messages?.[0]?.id

        };

    } catch (error) {

        console.error(
            "Meta Campaign API Error:",
            error.response?.data || error.message
        );

        return {
            success: false,

            error:
                error.response?.data?.error?.message ||
                error.message
        };

    }

};