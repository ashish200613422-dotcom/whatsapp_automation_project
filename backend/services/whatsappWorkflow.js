import axios from "axios";

export const sendWorkflowMessage = async ({
  phoneNumberId,
  accessToken,
  customerNumber,
  message,
}) => {
  try {
    const version = process.env.META_API_VERSION;

    if (!version || version.includes("XX")) {
      throw new Error("Configure a valid META_API_VERSION");
    }

    const response = await axios.post(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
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
        timeout: 15000,
      }
    );

    return response.data;

  } catch (error) {
    console.error(
      "WhatsApp workflow message error:",
      error.response?.data || error.message
    );

    throw new Error("Failed to send WhatsApp message");
  }
};