
import { userDB } from "../core/database.js";

import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        username: {
            type: String,
            unique: true,
            sparse: true,
            lowercase: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            select: false
        },

        googleId: {
            type: String,
            unique: true,
            sparse: true
        },

        profilePicture: {
            type: String,
            default: null
        },

        workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
        workspaceRole: { type: String, enum: ["owner", "admin", "manager", "agent", "analyst"], default: "owner" },
        memberStatus: { type: String, enum: ["active", "invited", "revoked"], default: "active" },
        availability: { type: String, enum: ["available", "away", "offline"], default: "available" },
        notificationPreferences: {
            inAppMessages: { type: Boolean, default: true },
            inAppAssignments: { type: Boolean, default: true },
            emailMessages: { type: Boolean, default: false },
            emailAssignments: { type: Boolean, default: false },
        },
    },
    {
        timestamps: true
    }
);

const User = userDB.model("User", userSchema);

export default User;
