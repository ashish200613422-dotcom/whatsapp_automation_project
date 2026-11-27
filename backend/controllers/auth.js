import {
    registerUser,
    loginUser,
    getCurrentUser,
    updateCurrentUser
} from "../services/auth.js";
import { accessCookieOptions, clearAccessCookieOptions } from "../core/cookies.js";

// REGISTER

export const register = async (req, res, next) => {
    try {
        const { name, username, email, password } = req.body;

        const result = await registerUser({
            name,
            username,
            email,
            password
        });

        res.cookie("access_token", result.token, accessCookieOptions);

        res.status(201).json({
            message: "Registration successful",

            user: result.user
        });

    } catch (error) {
        next(error);
    }
};


// LOGIN

export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const result = await loginUser({
            email,
            password
        });

        res.cookie("access_token", result.token, accessCookieOptions);

        res.status(200).json({
            message: "Login successful",

            user: result.user
        });

    } catch (error) {
        next(error);
    }
};


// GET LOGGED-IN USER

export const me = async (req, res, next) => {
    try {
        const user = await getCurrentUser(req.user.memberId);

        res.status(200).json({
            user
        });

    } catch (error) {
        next(error);
    }
};

export const updateMe = async (req, res, next) => {
    try {
        const user = await updateCurrentUser(req.user.memberId, req.body);
        res.status(200).json({ user });
    } catch (error) {
        next(error);
    }
};


// LOGOUT

export const logout = (req, res) => {

    res.clearCookie("access_token", clearAccessCookieOptions);

    res.status(200).json({
        message: "Logout successful"
    });
};
