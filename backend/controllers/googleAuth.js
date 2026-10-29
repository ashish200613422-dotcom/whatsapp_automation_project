import passport from "../config/passport.js";

import {
    generateAccessToken
} from "../services/googleAuthService.js";

import config from "../config/config.js";

export const startGoogleAuth = passport.authenticate("google", {
    scope: ["profile", "email"],
    session: false
});

export const handleGoogleCallback = (req, res, next) => {
    passport.authenticate(
        "google",
        {
            session: false
        },
        (error, user) => {
            if (error) {
                return next(error);
            }

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: "Google authentication failed"
                });
            }

            try {
                const token = generateAccessToken(user);

                res.cookie("access_token", token, {
                    httpOnly: true,

                    secure: config.nodeEnv === "production",

                    sameSite: "lax",

                    path: "/",

                    maxAge: 24 * 60 * 60 * 1000
                });

                return res.redirect(
                    `${config.frontendUrl}/dashboard`
                );
            } catch (tokenError) {
                return next(tokenError);
            }
        }
    )(req, res, next);
};