import {
    registerUser,
    loginUser,
    getCurrentUser
} from "../services/auth.js";

const cookieOptions = {
    httpOnly: true,

    secure: process.env.NODE_ENV === "production",

    sameSite: "lax",

    path: "/",

    maxAge: 24 * 60 * 60 * 1000
};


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

        res.cookie("access_token", result.token, cookieOptions);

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
        const { username, email, password } = req.body;

        const result = await loginUser({
            username,
            email,
            password
        });

        res.cookie("access_token", result.token, cookieOptions);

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
        const user = await getCurrentUser(req.user.id);

        res.status(200).json({
            user
        });

    } catch (error) {
        next(error);
    }
};


// LOGOUT

export const logout = (req, res) => {

    res.clearCookie("access_token", {
        httpOnly: true,

        secure: process.env.NODE_ENV === "production",

        sameSite: "lax",

        path: "/"
    });

    res.status(200).json({
        message: "Logout successful"
    });
};