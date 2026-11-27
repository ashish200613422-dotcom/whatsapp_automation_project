import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const contactSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },

        name: {
            type: String,
            trim: true,
            maxlength: 100,
            default: ""
        },

        // Digits only, with country code, no "+"  (e.g. 919876543210)
        // This is the same format WhatsApp uses for wa_id, so contacts
        // match incoming webhook conversations and can be sent to directly.
        phone: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            trim: true,
            lowercase: true,
            maxlength: 254,
            default: ""
        },

        segment: {
            type: String,
            trim: true,
            maxlength: 50,
            default: "General"
        },

        // WhatsApp consent. Matches the `optedIn` flag used by Campaign recipients.
        optedIn: {
            type: Boolean,
            default: false
        },

        optedInAt: {
            type: Date,
            default: null
        },

        tags: { type: [String], default: [] },
        attributes: { type: mongoose.Schema.Types.Mixed, default: {} },
        adAttribution: { type: mongoose.Schema.Types.Mixed, default: null },
        optInSource: { type: String, default: "" },
        optedOut: { type: Boolean, default: false },
        optedOutAt: { type: Date, default: null },
        suppressed: { type: Boolean, default: false },
        suppressionLists: { type: [String], default: [] },
        consentHistory: [{ status: { type: String, enum: ["opted_in", "opted_out", "suppressed", "unsuppressed"] }, at: { type: Date, default: Date.now }, source: { type: String, default: "" }, note: { type: String, default: "" } }],
        notes: [{ body: { type: String, required: true, maxlength: 2000 }, createdAt: { type: Date, default: Date.now }, createdBy: { type: mongoose.Schema.Types.ObjectId }, workflowRunId: { type: String, default: null }, stepIndex: { type: Number, default: null } }],

        source: {
            type: String,
            enum: ["manual", "csv_import", "bulk_api", "whatsapp_inbound", "shopify", "form", "meta_lead"],
            default: "manual"
        }
    },
    {
        timestamps: true
    }
);

// One contact per phone number per user
contactSchema.index({ userId: 1, phone: 1 }, { unique: true });
contactSchema.index({ userId: 1, createdAt: -1 });

const Contact = userDB.model("Contact", contactSchema);

export default Contact;
