import {
    createTemplate,
    listTemplates,
    removeTemplate
} from "../services/templateService.js";

export const createTemplateController = async (req, res, next) => {
    try {
        const {
            wabaId,
            templateData
        } = req.body;

        if (!wabaId || !templateData) {
            return res.status(400).json({
                success: false,
                message: "wabaId and templateData are required"
            });
        }

        const result = await createTemplate({
            userId: req.user.id,
            wabaId,
            accessToken: req.whatsappConnection.accessToken,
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
        const { wabaId } = req.params;

        const result = await listTemplates({
            userId: req.user.id,
            wabaId,
            accessToken: req.whatsappConnection.accessToken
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
        const result = await removeTemplate({
            userId: req.user.id,
            templateId: req.params.templateId,
            accessToken: req.whatsappConnection.accessToken
        });

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        next(error);
    }
};