import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";
const trackedLinkSchema = new mongoose.Schema({
    token: { type: String, required: true },
    buttonIndex: { type: Number, required: true },
    targetUrl: { type: String, required: true },
    clickCount: { type: Number, default: 0 },
    clickedAt: Date,
}, { _id: false });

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

        components: { type: Array, default: [] },
        personalizedValues: { type: mongoose.Schema.Types.Mixed, default: {} },

        status: {
            type: String,
            enum: [
                "pending",
                "sending",
                "sent",
                "delivered",
                "read",
                "failed",
                "unknown"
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

        attemptCount: { type: Number, default: 0 },
        requestKey: { type: String, default: null },
        sendStartedAt: Date,
        nextAttemptAt: { type: Date, default: null },
        replyCount: { type: Number, default: 0 },
        replyAt: Date,
        replyMessageIds: { type: [String], default: [] },
        trackedLinks: { type: [trackedLinkSchema], default: [] },
        clickedAt: Date,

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
        duplicatedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", default: null },
        retryOf: { type: mongoose.Schema.Types.ObjectId, ref: "Campaign", default: null },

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
        variableMappings: { type: mongoose.Schema.Types.Mixed, default: {} },

        phoneNumberId: {
            type: String,
            required: true
        },

        audience: { type: mongoose.Schema.Types.Mixed, default: { type: "manual" } },

        recipients: [
            recipientSchema
        ],

        status: {
            type: String,
            enum: [
                "draft",
                "scheduled",
                "cancelled",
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
        timezone: { type: String, default: "UTC", trim: true },

        startedAt: Date,
        completedAt: Date,
        workerLeaseUntil: { type: Date, default: null, index: true },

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

            replied: { type: Number, default: 0 },
            replyCount: { type: Number, default: 0 },
            clicked: { type: Number, default: 0 },
            clickCount: { type: Number, default: 0 },

            unknown: { type: Number, default: 0 },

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
campaignSchema.index({ userId: 1, "recipients.phone": 1, createdAt: -1 });
campaignSchema.index({ status: 1, scheduledAt: 1, workerLeaseUntil: 1, createdAt: 1 });
campaignSchema.index({ "recipients.trackedLinks.token": 1 }, { unique: true, sparse: true });
campaignSchema.index({ retryOf: 1 }, { unique: true, partialFilterExpression: { retryOf: { $type: "objectId" } } });


const Campaign = whatsappDB.model(
    "Campaign",
    campaignSchema
);

export default Campaign;
