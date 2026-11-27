import axios from "axios";
import config from "../core/config.js";

const META_BASE_URL = "https://graph.facebook.com";

const createMetaClient = (accessToken) => {
    if (!accessToken) {
        throw new Error("Meta access token is required");
    }

    if (!config.META_API_VERSION) {
        throw new Error("META_API_VERSION is not configured");
    }

    return axios.create({
        baseURL: `${META_BASE_URL}/${config.META_API_VERSION}`,

        headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json"
        },

        timeout: 15000
    });
};

export const createMetaTemplate = async ({
    wabaId,
    accessToken,
    templateData
}) => {
    const client = createMetaClient(accessToken);

    const response = await client.post(
        `/${wabaId}/message_templates`,
        templateData
    );

    return response.data;
};

export const updateMetaTemplate = async ({ templateId, accessToken, templateData }) => {
    const client = createMetaClient(accessToken);
    const response = await client.post(`/${encodeURIComponent(templateId)}`, templateData);
    return response.data;
};

export const uploadMetaTemplateSample = async ({ accessToken, file, format }) => {
    if (!config.META_APP_ID) throw Object.assign(new Error("META_APP_ID is required to upload template sample media"), { statusCode: 503 });
    const allowedTypes = { IMAGE: ["image/jpeg", "image/png"], VIDEO: ["video/mp4"], DOCUMENT: ["application/pdf"] };
    if (!allowedTypes[format]?.includes(file.mimetype)) throw Object.assign(new Error("Choose a sample file that matches the selected image, video, or document header"), { statusCode: 400 });
    if (format === "IMAGE" && file.size > 5 * 1024 * 1024) throw Object.assign(new Error("Image samples must be 5 MB or smaller"), { statusCode: 413 });
    const session = await axios.post(`${META_BASE_URL}/${config.META_API_VERSION}/${config.META_APP_ID}/uploads`, null, {
        params: { file_length: file.size, file_type: file.mimetype },
        headers: { Authorization: `Bearer ${accessToken}` }, timeout: 30000,
    });
    if (!session.data?.id) throw new Error("Meta did not return an upload session ID");
    const upload = await axios.post(`${META_BASE_URL}/${config.META_API_VERSION}/${encodeURIComponent(session.data.id)}`, file.buffer, {
        headers: { Authorization: `OAuth ${accessToken}`, file_offset: "0", "Content-Type": "application/octet-stream" },
        maxBodyLength: 17 * 1024 * 1024, timeout: 60000,
    });
    if (!upload.data?.h) throw new Error("Meta did not return a template header media handle");
    return upload.data.h;
};

export const getMetaTemplates = async ({
    wabaId,
    accessToken
}) => {
    const client = createMetaClient(accessToken);
    const data = [];
    let after;
    for (let page = 0; page < 100; page += 1) {
        const response = await client.get(`/${wabaId}/message_templates`, { params: { limit: 100, ...(after ? { after } : {}) } });
        data.push(...(response.data.data || []));
        const next = response.data.paging?.cursors?.after;
        if (!response.data.paging?.next || !next || next === after) break;
        after = next;
    }
    return { data };
};

export const deleteMetaTemplate = async ({
    wabaId,
    accessToken,
    templateName
}) => {
    const client = createMetaClient(accessToken);

    const response = await client.delete(
        `/${wabaId}/message_templates`,
        {
            params: {
                name: templateName
            }
        }
    );

    return response.data;
};
