import passport from "passport";

import { Strategy as GoogleStrategy } from "passport-google-oauth20";

import config from "./config.js";

import {
    findOrCreateGoogleUser
} from "../services/googleAuthService.js";

passport.use(
    new GoogleStrategy(
        {
            clientID: config.googleClientId,

            clientSecret: config.googleClientSecret,

            callbackURL: config.googleCallbackUrl,

            scope: ["profile", "email"]
        },

        async (accessToken, refreshToken, profile, done) => {
            try {
                const user = await findOrCreateGoogleUser(profile);

                return done(null, user);
            } catch (error) {
                return done(error, null);
            }
        }
    )
);

export default passport;