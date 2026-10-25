import {
    registerUser,
    loginUser,
    getCurrentUser
} from "../services/authService.js";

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
        const { name, email, password } = req.body;

        const result = await registerUser({
            name,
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
        const { email, password } = req.body;

        const result = await loginUser({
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