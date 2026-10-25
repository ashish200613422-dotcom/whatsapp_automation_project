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

export const getMetaTemplates = async ({
    wabaId,
    accessToken
}) => {
    const client = createMetaClient(accessToken);

    const response = await client.get(
        `/${wabaId}/message_templates`
    );

    return response.data;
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