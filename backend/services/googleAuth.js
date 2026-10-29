import jwt from "jsonwebtoken";

import User from "../models/user.js";

import config from "../config/config.js";

export const findOrCreateGoogleUser = async (profile) => {
    const googleId = profile.id;

    const email = profile.emails?.[0]?.value?.toLowerCase();

    const emailVerified = profile.emails?.[0]?.verified;

    const name = profile.displayName;

    const profilePicture = profile.photos?.[0]?.value || null;

    if (!googleId || !email || !name) {
        throw new Error("Required Google profile information is missing");
    }

    if (emailVerified !== true) {
        throw new Error("Google email must be verified");
    }

    // Find an existing Google account.
    let user = await User.findOne({ googleId });

    if (user) {
        return user;
    }

    // Prevent accidental linking to an existing account
    // that uses the same email address.
    const existingUser = await User.findOne({ email });

    if (existingUser) {
        throw new Error(
            "An account with this email already exists. Please sign in using your existing login method."
        );
    }

    // Create a new Google account.
    user = await User.create({
        name,
        email,
        googleId,
        profilePicture,
        authProvider: "google"
    });

    return user;
};

export const generateAccessToken = (user) => {
    return jwt.sign(
        {
            sub: user._id.toString()
        },
        config.jwtSecret,
        {
            expiresIn: "1d",
            issuer: "whatsapp-automation"
        }
    );
};