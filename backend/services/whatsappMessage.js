import axios from "axios";
import config from "../core/config.js";

export const sendWhatsAppText = async ({
  phoneNumberId,
  accessToken,
  to,
  message,
}) => {
  const response = await axios.post(
    `https://graph.facebook.com/${config.META_API_VERSION}/${phoneNumberId}/messages`,
    {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to,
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
};