import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

import auth from "./routes/auth.js";
import config from "./core/config.js";

const app = express();


// Parse incoming JSON

app.use(express.json());


// Parse cookies

app.use(cookieParser());


// Configure CORS

app.use(
    cors({
        origin: config.frontendUrl,
        credentials: true
    })
);


// Authentication routes

app.use("/api/auth", auth);


// Test route

app.get("/", (req, res) => {
    console.log("WhatsApp Automation API is running")
    res.sendStatus(204);
    res.json({
        message: "WhatsApp Automation API is running"
    });
});


// Error handling

app.use((err, req, res, next) => {

    if (res.headersSent) {
        return next(err);
    }

    if (err.code === 11000) {
        return res.status(409).json({
            message: "Email already registered"
        });
    }

    const statusCode = err.statusCode || 500;

    if (statusCode === 500) {
        console.error("API request failed:", err);
    }

    res.status(statusCode).json({
        message:
            statusCode === 500
                ? "Internal server error"
                : err.message
    });
});

export default app;