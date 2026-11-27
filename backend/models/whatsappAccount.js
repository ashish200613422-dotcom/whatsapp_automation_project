import mongoose from "mongoose";
import { whatsappDB } from "../core/database.js";

const whatsappAccountSchema = new mongoose.Schema({

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    wabaId: {
        type: String,
        required: true,
        unique: true
    },

    phoneNumberId: {
        type: String,
        required: true,
        unique: true
    },

    displayPhoneNumber: {
        type: String
    },

    businessName: {
        type: String
    },

    accessToken: {
        type: String,
        required: true,
        select: false
    },

    tokenExpiresAt: {
        type: Date,
        default: null
    },

    status: {
        type: String,
        enum: ["CONNECTED", "DISCONNECTED", "PENDING"],
        default: "PENDING"
    }

}, {
    timestamps: true
});

const WhatsAppAccount =
  whatsappDB.models.WhatsAppAccount ||
  whatsappDB.model("WhatsAppAccount", whatsappAccountSchema);

export default WhatsAppAccount;
