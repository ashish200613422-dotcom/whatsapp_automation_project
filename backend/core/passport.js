import passport from "passport";

import { Strategy as GoogleStrategy } from "passport-google-oauth20";

import config from "./config.js";

passport.use(
    new GoogleStrategy(
        {
            clientID: config.googleClientId,

            clientSecret: config.googleClientSecret,

            callbackURL: config.googleCallbackUrl,

            scope: ["profile", "email"]
        },

        async (accessToken, refreshToken, profile, done) => {
            // Account creation/linking is purpose-bound and handled by the callback
            // controller after validating the signed, single-use OAuth state.
            return done(null, profile);
        }
    )
);

export default passport;
