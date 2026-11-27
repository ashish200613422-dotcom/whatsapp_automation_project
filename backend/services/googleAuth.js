import crypto from "node:crypto";
import jwt from "jsonwebtoken";

import config from "../core/config.js";

const STATE_TTL_MS = 10 * 60 * 1000;
const getUserModel = async (provided) => provided || (await import("../models/user.js")).default;

export const getVerifiedGoogleIdentity = (profile) => {
    const googleId = profile?.id;
    const email = profile?.emails?.[0]?.value?.trim().toLowerCase();
    const emailVerified = profile?._json?.email_verified === true || profile?.emails?.[0]?.verified === true;
    const name = profile?.displayName?.trim();
    const profilePicture = profile?.photos?.[0]?.value || null;

    if (!googleId || !email || !name) {
        const error = new Error("Required Google profile information is missing");
        error.code = "GOOGLE_PROFILE_INCOMPLETE";
        throw error;
    }
    if (!emailVerified) {
        const error = new Error("Google email must be verified");
        error.code = "GOOGLE_EMAIL_UNVERIFIED";
        throw error;
    }
    return { googleId, email, name, profilePicture };
};

export const createGoogleOAuthState = async ({ purpose, memberId } = {}) => {
    const GoogleOAuthState = (await import("../models/googleOAuthState.js")).default;
    const jti = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + STATE_TTL_MS);
    const state = jwt.sign({ purpose, ...(memberId ? { memberId: String(memberId) } : {}), jti }, config.JWT_SECRET, {
        expiresIn: "10m",
        issuer: "whatsapp-automation-google-oauth",
    });
    await GoogleOAuthState.create({ jti, purpose, expiresAt });
    return state;
};

export const consumeGoogleOAuthState = async (state) => {
    let decoded;
    try {
        decoded = jwt.verify(state, config.JWT_SECRET, { issuer: "whatsapp-automation-google-oauth" });
    } catch {
        return null;
    }
    if (!decoded.jti || !["login", "link"].includes(decoded.purpose)) return null;
    const GoogleOAuthState = (await import("../models/googleOAuthState.js")).default;
    const record = await GoogleOAuthState.findOneAndDelete({
        jti: decoded.jti,
        purpose: decoded.purpose,
        expiresAt: { $gt: new Date() },
    });
    return record ? decoded : null;
};

export const findOrCreateGoogleUser = async (profile, providedUserModel) => {
    const UserModel = await getUserModel(providedUserModel);
    const identity = getVerifiedGoogleIdentity(profile);
    const linkedUser = await UserModel.findOne({ googleId: identity.googleId });
    if (linkedUser) return linkedUser;

    const existingEmail = await UserModel.findOne({ email: identity.email });
    if (existingEmail) {
        const error = new Error("An account with this email already exists. Sign in with your existing account, then link Google.");
        error.code = "GOOGLE_ACCOUNT_CONFLICT";
        throw error;
    }

    try {
        const user = new UserModel({
            name: identity.name,
            email: identity.email,
            googleId: identity.googleId,
            profilePicture: identity.profilePicture,
        });
        user.workspaceId = user._id;
        user.workspaceRole = "owner";
        await user.save();
        return user;
    } catch (error) {
        if (error.code !== 11000) throw error;
        // A concurrent callback may have created the Google identity or email.
        const racedUser = await UserModel.findOne({ googleId: identity.googleId });
        if (racedUser) return racedUser;
        const conflict = new Error("An account with this email already exists. Sign in with your existing account, then link Google.");
        conflict.code = "GOOGLE_ACCOUNT_CONFLICT";
        throw conflict;
    }
};

export const linkGoogleIdentity = async ({ memberId, profile }, providedUserModel) => {
    const UserModel = await getUserModel(providedUserModel);
    const identity = getVerifiedGoogleIdentity(profile);
    const user = await UserModel.findById(memberId);
    if (!user || user.memberStatus !== "active") {
        const error = new Error("Sign in to an active Loopline account before linking Google.");
        error.code = "GOOGLE_LINK_ACCOUNT_INVALID";
        throw error;
    }
    if (user.email.toLowerCase() !== identity.email) {
        const error = new Error("The verified Google email must match the email on your Loopline account.");
        error.code = "GOOGLE_LINK_EMAIL_MISMATCH";
        throw error;
    }

    const linkedAccount = await UserModel.findOne({ googleId: identity.googleId });
    if (linkedAccount && linkedAccount._id.toString() !== user._id.toString()) {
        const error = new Error("This Google account is already linked to another Loopline account.");
        error.code = "GOOGLE_IDENTITY_ALREADY_LINKED";
        throw error;
    }
    if (user.googleId && user.googleId !== identity.googleId) {
        const error = new Error("A different Google account is already linked to this Loopline account.");
        error.code = "GOOGLE_ACCOUNT_ALREADY_LINKED";
        throw error;
    }

    if (!user.googleId) {
        user.googleId = identity.googleId;
        user.profilePicture = user.profilePicture || identity.profilePicture;
        try {
            await user.save();
        } catch (error) {
            if (error.code !== 11000) throw error;
            const conflict = new Error("This Google account is already linked to another Loopline account.");
            conflict.code = "GOOGLE_IDENTITY_ALREADY_LINKED";
            throw conflict;
        }
    }
    return user;
};

export const generateAccessToken = (user) => jwt.sign(
    { sub: user._id.toString() },
    config.JWT_SECRET,
    { expiresIn: "1d", issuer: "whatsapp-automation" }
);
