import Template from "../models/templates.js";
import config from "../core/config.js";

import {
    createMetaTemplate,
    getMetaTemplates,
    deleteMetaTemplate,
    updateMetaTemplate as updateMetaTemplateRemote,
    uploadMetaTemplateSample as uploadMetaTemplateSampleRemote
} from "./meta_services.js";

const validateTemplateData = (data) => {
    const name = String(data.name || "").trim().toLowerCase();
    const language = String(data.language || "").trim();
    const category = String(data.category || "").trim().toUpperCase();
    const components = data.components;
    if (!/^[a-z0-9_]{1,512}$/.test(name)) throw Object.assign(new Error("Template names must use lowercase letters, numbers, and underscores"), { statusCode: 400 });
    if (!/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)) throw Object.assign(new Error("Choose a valid template language code"), { statusCode: 400 });
    if (!["MARKETING", "UTILITY", "AUTHENTICATION"].includes(category)) throw Object.assign(new Error("Choose a supported template category"), { statusCode: 400 });
    if (!Array.isArray(components) || components.length < 1 || components.length > 10) throw Object.assign(new Error("Templates require 1 to 10 components"), { statusCode: 400 });
    const types = components.map((component) => String(component?.type || "").toUpperCase());
    if (types.filter((type) => type === "BODY").length !== 1 || types.some((type) => !["HEADER", "BODY", "FOOTER", "BUTTONS"].includes(type)) || new Set(types).size !== types.length) {
        throw Object.assign(new Error("Include one body and at most one header, footer, and buttons component"), { statusCode: 400 });
    }
    for (const component of components) {
        const type = String(component.type).toUpperCase();
        const headerFormat = type === "HEADER" ? String(component.format || "TEXT").toUpperCase() : "";
        if ((["BODY", "FOOTER"].includes(type) || (type === "HEADER" && headerFormat === "TEXT")) && (typeof component.text !== "string" || !component.text.trim() || component.text.length > (type === "BODY" ? 1024 : 60))) {
            throw Object.assign(new Error(`${type} text is required and must fit its character limit`), { statusCode: 400 });
        }
        if (type === "HEADER" && !["TEXT", "IMAGE", "VIDEO", "DOCUMENT"].includes(headerFormat)) {
            throw Object.assign(new Error("Header format must be text, image, video, or document"), { statusCode: 400 });
        }
        if (type === "HEADER" && headerFormat !== "TEXT" && (typeof component.example?.header_handle?.[0] !== "string" || !component.example.header_handle[0].trim())) throw Object.assign(new Error("Upload sample media for this template header"), { statusCode: 400 });
        if (["HEADER", "BODY", "FOOTER"].includes(type) && typeof component.text === "string") {
            const variables = [...new Set(Array.from(component.text.matchAll(/\{\{(\d+)\}\}/g), (match) => match[1]))];
            if (variables.some((variable, index) => variable !== String(index + 1))) throw Object.assign(new Error(`${type} variables must be numbered sequentially from {{1}}`), { statusCode: 400 });
            if (type === "FOOTER" && variables.length) throw Object.assign(new Error("Footer text cannot contain variables"), { statusCode: 400 });
            if (variables.length) {
                const samples = type === "HEADER" ? component.example?.header_text : component.example?.body_text?.[0];
                if (!Array.isArray(samples) || samples.length < variables.length || samples.slice(0, variables.length).some((sample) => typeof sample !== "string" || !sample.trim())) {
                    throw Object.assign(new Error(`Provide a sample value for every ${type.toLowerCase()} variable`), { statusCode: 400 });
                }
            }
        }
        if (type === "BUTTONS") {
            const buttons = component.buttons;
            if (!Array.isArray(buttons) || buttons.length < 1 || buttons.length > 3 || buttons.some((button) => typeof button.text !== "string" || !button.text.trim() || button.text.length > 25 || !["URL", "PHONE_NUMBER", "QUICK_REPLY"].includes(String(button.type).toUpperCase()))) {
                throw Object.assign(new Error("Buttons need a supported type and a label of up to 25 characters; use at most three buttons"), { statusCode: 400 });
            }
            const kinds = buttons.map((button) => String(button.type).toUpperCase());
            const hasQuickReplies = kinds.includes("QUICK_REPLY");
            if (hasQuickReplies && (kinds.length > 3 || kinds.some((kind) => kind !== "QUICK_REPLY"))) throw Object.assign(new Error("Quick reply buttons cannot be mixed with call-to-action buttons"), { statusCode: 400 });
            if (!hasQuickReplies && (kinds.length > 2 || kinds.filter((kind) => kind === "PHONE_NUMBER").length > 1)) throw Object.assign(new Error("Use up to two call-to-action buttons with at most one phone button"), { statusCode: 400 });
            const appBaseUrl = String(config.frontendUrl || "").replace(/\/+$/, "");
            for (const button of buttons.filter((item) => String(item.type).toUpperCase() === "URL")) {
                if (typeof button.url !== "string" || !/^https:\/\//i.test(button.url)) throw Object.assign(new Error("URL buttons require a complete HTTPS URL"), { statusCode: 400 });
                if (button.url.includes("{{")) {
                    const sample = Array.isArray(button.example) ? button.example[0] : "";
                    if (button.url !== `${appBaseUrl}/r/{{1}}` || typeof sample !== "string" || !sample.startsWith(`${appBaseUrl}/r/`) || sample.includes("{{")) {
                        throw Object.assign(new Error(`Dynamic URL buttons must use ${appBaseUrl}/r/{{1}} and provide a matching example URL`), { statusCode: 400 });
                    }
                }
            }
            if (buttons.some((button) => String(button.type).toUpperCase() === "PHONE_NUMBER" && (typeof button.phone_number !== "string" || !/^\+[1-9]\d{7,14}$/.test(button.phone_number)))) throw Object.assign(new Error("Phone buttons require a number in international format"), { statusCode: 400 });
        }
    }
    return { name, language, category, components };
};

export const createTemplate = async ({
    userId,
    wabaId,
    accessToken,
    templateData
}) => {
    templateData = validateTemplateData(templateData);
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

    const metaTemplates = metaResponse.data ?? [];
    for (const remote of metaTemplates) {
        if (!remote.name || !remote.language || !remote.category) continue;
        await Template.findOneAndUpdate(
            { userId, wabaId, name: remote.name, language: remote.language },
            { $set: {
                metaTemplateId: remote.id ?? null,
                category: ["UTILITY", "MARKETING", "AUTHENTICATION"].includes(remote.category) ? remote.category : "UTILITY",
                components: Array.isArray(remote.components) ? remote.components : [],
                status: remote.status || "PENDING",
                qualityScore: remote.quality_score ?? null,
                rejectedReason: remote.rejected_reason || "",
            }, $setOnInsert: { userId, wabaId, name: remote.name, language: remote.language } },
            { upsert: true, new: true, runValidators: true }
        );
    }
    return {
        templates: await Template.find({ userId, wabaId }).sort({ createdAt: -1 }),
        metaTemplates,
    };
};

export const updateTemplate = async ({ userId, templateId, accessToken, templateData }) => {
    const template = await Template.findOne({ _id: templateId, userId });
    if (!template) throw Object.assign(new Error("Template not found"), { statusCode: 404 });
    if (!template.metaTemplateId) throw Object.assign(new Error("This template has no Meta template ID and cannot be edited remotely"), { statusCode: 409 });
    const validated = validateTemplateData({
        name: template.name,
        language: template.language,
        category: templateData.category || template.category,
        components: templateData.components,
    });
    const metaResponse = await updateMetaTemplateRemote({
        templateId: template.metaTemplateId,
        accessToken,
        templateData: { category: validated.category, components: validated.components },
    });
    template.category = validated.category;
    template.components = validated.components;
    template.status = metaResponse.status || "PENDING";
    template.qualityScore = null;
    template.rejectedReason = "";
    await template.save();
    return { template, metaResponse };
};

export const uploadTemplateMediaSample = ({ accessToken, file, format }) => uploadMetaTemplateSampleRemote({ accessToken, file, format });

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
        const error = new Error("Template not found");
        error.statusCode = 404;
        throw error;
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
