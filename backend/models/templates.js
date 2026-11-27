import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";

const templateSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true
        },

        wabaId: {
            type: String,
            required: true
        },

        metaTemplateId: {
            type: String,
            default: null
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        language: {
            type: String,
            required: true,
            default: "en_US"
        },

        category: {
            type: String,
            enum: [
                "UTILITY",
                "MARKETING",
                "AUTHENTICATION"
            ],
            required: true
        },

        components: {
            type: [mongoose.Schema.Types.Mixed],
            required: true
        },

        status: {
            type: String,
            default: "PENDING"
        },
        qualityScore: { type: mongoose.Schema.Types.Mixed, default: null },
        rejectedReason: { type: String, default: "" },
    },
    {
        timestamps: true
    }
);

const Template = whatsappDB.model("Template", templateSchema);

export default Template;
