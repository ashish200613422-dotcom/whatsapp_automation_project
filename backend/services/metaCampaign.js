import axios from "axios";
import config from "../core/config.js";


export const getMetaCampaignGraphApi = (apiVersion = config.META_API_VERSION) =>
    `https://graph.facebook.com/${apiVersion}`;

const GRAPH_API = getMetaCampaignGraphApi();


// ========================================
// SEND WHATSAPP TEMPLATE MESSAGE
// ========================================

export const sendCampaignMessage = async ({
    phoneNumberId,
    accessToken,
    phone,
    templateName,
    language,
    components,
    requestKey,
    timeoutMs = 30_000,
}) => {

    try {

        const response = await axios.post(
            `${GRAPH_API}/${phoneNumberId}/messages`,

            {
                messaging_product: "whatsapp",

                recipient_type: "individual",

                to: phone,

                type: "template",

                ...(requestKey ? { biz_opaque_callback_data: requestKey } : {}),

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
                },
                timeout: timeoutMs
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
                error.message,
            retryable: error.response?.status === 429 || [4, 17, 613, 80007, 130429, 131056].includes(Number(error.response?.data?.error?.code)),
            ambiguous: !error.response || Number(error.response.status) >= 500,
        };

    }

};
