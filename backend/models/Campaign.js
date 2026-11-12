import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";
const recipientSchema = new mongoose.Schema(
    {
        phone: {
            type: String,
            required: true
        },

        name: {
            type: String,
            default: ""
        },

        optedIn: {
            type: Boolean,
            required: true,
            default: false
        },

        status: {
            type: String,
            enum: [
                "pending",
                "sent",
                "delivered",
                "read",
                "failed"
            ],
            default: "pending"
        },

        messageId: {
            type: String,
            default: null
        },

        error: {
            type: String,
            default: null
        },

        sentAt: Date,
        deliveredAt: Date,
        readAt: Date
    },
    { timestamps: true }
);


const campaignSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            index: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        description: {
            type: String,
            default: ""
        },

        type: {
            type: String,
            enum: [
                "marketing",
                "utility",
                "authentication"
            ],
            default: "marketing"
        },

        templateName: {
            type: String,
            required: true
        },

        language: {
            type: String,
            default: "en"
        },

        components: {
            type: Array,
            default: []
        },

        phoneNumberId: {
            type: String,
            required: true
        },

        recipients: [
            recipientSchema
        ],

        status: {
            type: String,
            enum: [
                "draft",
                "scheduled",
                "running",
                "paused",
                "completed",
                "failed"
            ],
            default: "draft"
        },

        scheduledAt: {
            type: Date,
            default: null
        },

        startedAt: Date,
        completedAt: Date,

        stats: {
            total: {
                type: Number,
                default: 0
            },

            sent: {
                type: Number,
                default: 0
            },

            delivered: {
                type: Number,
                default: 0
            },

            read: {
                type: Number,
                default: 0
            },

            failed: {
                type: Number,
                default: 0
            }
        }
    },
    {
        timestamps: true
    }
);


campaignSchema.index({
    userId: 1,
    createdAt: -1
});


const Campaign = whatsappDB.model(
    "Campaign",
    campaignSchema
);

export default Campaign;