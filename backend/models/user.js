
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
        }
    },
    {
        timestamps: true
    }
);

const User = userDB.model("User", userSchema);

export default User;
