import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import googleAuth from "./routes/googleAuth.js"

import auth from "./routes/auth.js";
import config from "./core/config.js";
import templates from "./routes/templates.js";
import whatsappAccountRoutes from "./routes/whatsappAccount.js"
import errorMiddleware from "./middleware/errorMiddleware.js";
import webhook from "./routes/webhook.js";
import conversation from "./routes/conversation.js";
import message from "./routes/message.js";
import workflow from "./routes/workflow.js";
import campaign from "./routes/campaign.js";
import contacts from "./routes/contacts.js";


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
app.use("/api/auth",googleAuth);

// Test route

app.get("/", (req, res) => {
    console.log("WhatsApp Automation API is running")
    res.status(200).json({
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
            message: err.keyPattern?.username
                ? "Username already taken"
                : "Email already registered"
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
app.use("/api/templates", templates);

app.use(
    "/api/whatsapp/webhook",
    webhook
);

app.use(
    "/api/whatsapp",
    whatsappAccountRoutes
);
app.use("/api/conversations", conversation);

app.use("/api/messages", message);
app.use("/api/workflows", workflow);
app.use("/api/campaigns", campaign);
app.use("/api/contacts", contacts);
app.use(errorMiddleware);
export default app;