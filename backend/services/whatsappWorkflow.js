import axios from "axios";
import config from "../core/config.js";

export const sendWorkflowMessage = async ({
  phoneNumberId,
  accessToken,
  customerNumber,
  message,
  timeoutMs = 15000,
}) => {
  try {
    const response = await axios.post(
      `https://graph.facebook.com/${config.META_API_VERSION}/${phoneNumberId}/messages`,
      {
        messaging_product: "whatsapp",

        recipient_type: "individual",

        to: customerNumber,

        type: "text",

        text: {
          preview_url: false,
          body: message,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        timeout: timeoutMs,
      }
    );

    return response.data;

  } catch (error) {
    console.error(
      "WhatsApp workflow message error:",
      error.response?.data || error.message
    );

    const sendError = new Error("Failed to send WhatsApp message");
    sendError.retryable = error.response?.status === 429 || [4, 17, 613, 80007, 130429, 131056].includes(Number(error.response?.data?.error?.code));
    sendError.ambiguous = !error.response || Number(error.response.status) >= 500;
    throw sendError;
  }
};
