import {
    createTemplate,
    listTemplates,
    removeTemplate,
    updateTemplate,
    uploadTemplateMediaSample
} from "../services/templates.js";
import { getBusinessWhatsAppAccountWithToken } from "../services/whatsappAccount.js";
import Template from "../models/templates.js";

export const createTemplateController = async (req, res, next) => {
    try {
        const templateData = req.body.templateData || req.body;

        if (!templateData?.name || !templateData?.language || !templateData?.category || !Array.isArray(templateData?.components)) {
            return res.status(400).json({
                success: false,
                message: "name, language, category, and components are required"
            });
        }
        const account = await getBusinessWhatsAppAccountWithToken(req.user.id, req.body.wabaId);

        const result = await createTemplate({
            userId: req.user.id,
            wabaId: account.wabaId,
            accessToken: account.accessToken,
            templateData
        });

        return res.status(201).json({
            success: true,
            message: "Template submitted successfully",
            data: result
        });
    } catch (error) {
        next(error);
    }
};

export const listTemplatesController = async (req, res, next) => {
    try {
        const account = await getBusinessWhatsAppAccountWithToken(req.user.id, req.query.wabaId);

        const result = await listTemplates({
            userId: req.user.id,
            wabaId: account.wabaId,
            accessToken: account.accessToken
        });

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        next(error);
    }
};

export const deleteTemplateController = async (req, res, next) => {
    try {
        const template = await Template.findOne({ _id: req.params.templateId, userId: req.user.id });
        if (!template) return res.status(404).json({ success: false, message: "Template not found" });
        const account = await getBusinessWhatsAppAccountWithToken(req.user.id, template.wabaId);
        const result = await removeTemplate({
            userId: req.user.id,
            templateId: req.params.templateId,
            accessToken: account.accessToken
        });

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        next(error);
    }
};

export const updateTemplateController = async (req, res, next) => {
    try {
        const template = await Template.findOne({ _id: req.params.templateId, userId: req.user.id });
        if (!template) return res.status(404).json({ success: false, message: "Template not found" });
        const account = await getBusinessWhatsAppAccountWithToken(req.user.id, template.wabaId);
        const result = await updateTemplate({ userId: req.user.id, templateId: req.params.templateId, accessToken: account.accessToken, templateData: req.body });
        return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
};

export const uploadTemplateMediaSampleController = async (req, res, next) => {
    try {
        if (!req.file) return res.status(400).json({ success: false, message: "Choose an image, MP4 video, or PDF sample" });
        const account = await getBusinessWhatsAppAccountWithToken(req.user.id, req.body.wabaId);
        const handle = await uploadTemplateMediaSample({ accessToken: account.accessToken, file: req.file, format: req.body.format });
        return res.status(201).json({ success: true, data: { handle } });
    } catch (error) { return next(error); }
};
