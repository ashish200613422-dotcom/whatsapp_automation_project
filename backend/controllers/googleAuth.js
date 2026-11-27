import passport from "../core/passport.js";
import config from "../core/config.js";
import { accessCookieOptions } from "../core/cookies.js";
import {
    createGoogleOAuthState,
    consumeGoogleOAuthState,
    findOrCreateGoogleUser,
    linkGoogleIdentity,
    generateAccessToken,
} from "../services/googleAuth.js";

const authOptions = (state) => ({ scope: ["profile", "email"], session: false, state });
const setOAuthStateCookie = (res, state) => res.cookie("google_oauth_state", state, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: 10 * 60 * 1000,
});

export const startGoogleAuth = async (req, res, next) => {
    try {
        const state = await createGoogleOAuthState({ purpose: "login" });
        setOAuthStateCookie(res, state);
        return passport.authenticate("google", authOptions(state))(req, res, next);
    } catch (error) {
        return next(error);
    }
};

export const startGoogleLink = async (req, res, next) => {
    try {
        const state = await createGoogleOAuthState({ purpose: "link", memberId: req.user.memberId });
        setOAuthStateCookie(res, state);
        return passport.authenticate("google", authOptions(state))(req, res, next);
    } catch (error) {
        return next(error);
    }
};

const setAccessCookie = (res, user) => res.cookie("access_token", generateAccessToken(user), accessCookieOptions);

const redirectWithStatus = (res, status) => res.redirect(
    `${config.frontendUrl}/login?google${status === "conflict" ? "Conflict" : "Error"}=${status === "conflict" ? "1" : encodeURIComponent(status)}`
);

export const handleGoogleCallback = (req, res, next) => {
    passport.authenticate("google", { session: false }, async (passportError, profile) => {
        const stateMatchesBrowser = Boolean(req.cookies?.google_oauth_state) && req.cookies.google_oauth_state === req.query.state;
        res.clearCookie("google_oauth_state", { httpOnly: true, secure: config.cookieSecure, sameSite: "lax", path: "/" });
        if (!stateMatchesBrowser) return redirectWithStatus(res, "invalid_state");
        if (passportError) {
            if (passportError.code === "GOOGLE_EMAIL_UNVERIFIED") return redirectWithStatus(res, "unverified");
            return next(passportError);
        }
        if (!profile) return redirectWithStatus(res, "failed");

        try {
            const state = await consumeGoogleOAuthState(req.query.state);
            if (!state) return redirectWithStatus(res, "invalid_state");

            let user;
            if (state.purpose === "link") {
                if (!state.memberId) return redirectWithStatus(res, "invalid_state");
                user = await linkGoogleIdentity({ memberId: state.memberId, profile });
                setAccessCookie(res, user);
                return res.redirect(`${config.frontendUrl}/dashboard?googleLinked=1`);
            }

            user = await findOrCreateGoogleUser(profile);
            setAccessCookie(res, user);
            return res.redirect(`${config.frontendUrl}/dashboard`);
        } catch (error) {
            if (error.code === "GOOGLE_ACCOUNT_CONFLICT") return redirectWithStatus(res, "conflict");
            if (["GOOGLE_IDENTITY_ALREADY_LINKED", "GOOGLE_ACCOUNT_ALREADY_LINKED"].includes(error.code)) return redirectWithStatus(res, "already_linked");
            if (error.code === "GOOGLE_LINK_EMAIL_MISMATCH") return redirectWithStatus(res, "email_mismatch");
            if (error.code === "GOOGLE_EMAIL_UNVERIFIED") return redirectWithStatus(res, "unverified");
            if (error.code === "GOOGLE_LINK_ACCOUNT_INVALID") return redirectWithStatus(res, "sign_in_required");
            return next(error);
        }
    })(req, res, next);
};
