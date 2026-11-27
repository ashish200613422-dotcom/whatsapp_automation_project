import axios from "axios";
import config from "../core/config.js";

export const uploadWhatsAppMedia = async ({ phoneNumberId, accessToken, file }) => {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("file", new Blob([file.buffer], { type: file.mimetype }), file.originalname);
  const response = await axios.post(
    `https://graph.facebook.com/${config.META_API_VERSION}/${phoneNumberId}/media`,
    form,
    { headers: { Authorization: `Bearer ${accessToken}` }, timeout: 60000, maxBodyLength: 17 * 1024 * 1024 }
  );
  if (!response.data?.id) throw new Error("Meta did not return a media ID");
  return response.data.id;
};

export const sendWhatsAppMedia = async ({ phoneNumberId, accessToken, to, mediaId, mediaType, caption, filename }) => {
  const media = { id: mediaId };
  if (caption && ["image", "video", "document"].includes(mediaType)) media.caption = caption;
  if (mediaType === "document" && filename) media.filename = filename;
  const response = await axios.post(
    `https://graph.facebook.com/${config.META_API_VERSION}/${phoneNumberId}/messages`,
    { messaging_product: "whatsapp", recipient_type: "individual", to, type: mediaType, [mediaType]: media },
    { headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" }, timeout: 15000 }
  );
  return response.data;
};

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
