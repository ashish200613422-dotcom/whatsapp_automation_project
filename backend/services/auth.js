import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/user.js";
import config from "../core/config.js";

const createToken = (userId) => {
    return jwt.sign(
        {
            sub: userId.toString()
        },
        config.JWT_SECRET,
        {
            expiresIn: "1d"
        }
    );
};


// REGISTER USER

export const registerUser = async ({
    name,
    username,
    email,
    password
}) => {

    if (
        typeof name !== "string" ||
        !name.trim() ||
        typeof username !== "string" ||
        !username.trim() ||
        typeof email !== "string" ||
        !email.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        const error = new Error("Name, username, email, and password are required");
        error.statusCode = 400;
        throw error;
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUsername = await User.findOne({
        username: normalizedUsername
    });

    if (existingUsername) {
        const error = new Error("Username already taken");
        error.statusCode = 409;
        throw error;
    }

    const existingUser = await User.findOne({
        email: normalizedEmail
    });

    if (existingUser) {
        const error = new Error("Email already registered");
        error.statusCode = 409;
        throw error;
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
        name,
        username: normalizedUsername,
        email: normalizedEmail,
        password: hashedPassword
    });

    const token = createToken(user._id);

    return {
        user: {
            id: user._id,
            name: user.name,
            username: user.username,
            email: user.email,
            role: user.role
        },
        token
    };
};


// LOGIN USER

export const loginUser = async ({
    username,
    email,
    password
}) => {

    if (
        typeof username !== "string" ||
        !username.trim() ||
        typeof email !== "string" ||
        !email.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        const error = new Error("Username, email, and password are required");
        error.statusCode = 400;
        throw error;
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
        email: normalizedEmail
    }).select("+password");

    if (!user || !user.password) {
        const error = new Error("Invalid username, email, or password");
        error.statusCode = 401;
        throw error;
    }

    const isPasswordValid = await bcrypt.compare(
        password,
        user.password
    );

    if (!isPasswordValid) {
        const error = new Error("Invalid username, email, or password");
        error.statusCode = 401;
        throw error;
    }

    if (user.username && user.username !== normalizedUsername) {
        const error = new Error("Invalid username, email, or password");
        error.statusCode = 401;
        throw error;
    }

    if (!user.username) {
        const existingUsername = await User.findOne({
            username: normalizedUsername
        });

        if (existingUsername) {
            const error = new Error("Username already taken");
            error.statusCode = 409;
            throw error;
        }

        user.username = normalizedUsername;
        await user.save();
    }

    const token = createToken(user._id);

    return {
        user: {
            id: user._id,
            name: user.name,
            username: user.username,
            email: user.email,
            role: user.role
        },
        token
    };
};


// GET CURRENT USER

export const getCurrentUser = async (userId) => {

    const user = await User.findById(userId).select(
        "_id name username email role createdAt"
    );

    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    return user;
};