import Template from "../models/templates.js";

import {
    createMetaTemplate,
    getMetaTemplates,
    deleteMetaTemplate
} from "./meta_services.js";

export const createTemplate = async ({
    userId,
    wabaId,
    accessToken,
    templateData
}) => {
    const metaResponse = await createMetaTemplate({
        wabaId,
        accessToken,
        templateData
    });

    const template = await Template.create({
        userId,
        wabaId,

        metaTemplateId: metaResponse.id ?? null,

        name: templateData.name,
        language: templateData.language,
        category: templateData.category,
        components: templateData.components,

        status: metaResponse.status ?? "SUBMITTED"
    });

    return {
        template,
        metaResponse
    };
};

export const listTemplates = async ({
    userId,
    wabaId,
    accessToken
}) => {
    const metaResponse = await getMetaTemplates({
        wabaId,
        accessToken
    });

    return {
        templates: await Template.find({
            userId,
            wabaId
        }).sort({ createdAt: -1 }),

        metaTemplates: metaResponse.data ?? []
    };
};

export const removeTemplate = async ({
    userId,
    templateId,
    accessToken
}) => {
    const template = await Template.findOne({
        _id: templateId,
        userId
    });

    if (!template) {
        throw new Error("Template not found");
    }

    await deleteMetaTemplate({
        wabaId: template.wabaId,
        accessToken,
        templateName: template.name
    });

    await Template.deleteOne({
        _id: template._id,
        userId
    });

    return {
        message: "Template deleted successfully"
    };
};