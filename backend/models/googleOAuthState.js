import mongoose from "mongoose";
import { userDB } from "../core/database.js";

const googleOAuthStateSchema = new mongoose.Schema({
    jti: { type: String, required: true, unique: true },
    purpose: { type: String, enum: ["login", "link"], required: true },
    expiresAt: { type: Date, required: true, expires: 0 },
}, { timestamps: true });

const GoogleOAuthState = userDB.model("GoogleOAuthState", googleOAuthStateSchema);
export default GoogleOAuthState;
