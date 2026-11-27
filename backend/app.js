import express from "express";
import crypto from "node:crypto";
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
import team from "./routes/team.js";
import analytics from "./routes/analytics.js";
import integrations from "./routes/integrations.js";
import cannedResponses from "./routes/cannedResponse.js";
import notifications from "./routes/notifications.js";
import campaignTracking from "./routes/campaignTracking.js";
import leadForms from "./routes/leadForms.js";
import metaAds from "./routes/metaAds.js";
import payments from "./routes/payments.js";
import { createOriginProtection } from "./middleware/originProtection.js";


const app = express();
if (config.trustProxy) app.set("trust proxy", config.trustProxy);

app.use((req, res, next) => {
    req.requestId = crypto.randomUUID();
    res.setHeader("X-Request-Id", req.requestId);
    next();
});


// Parse incoming JSON

app.use(express.json({
    verify: (req, res, buffer) => {
        if (req.originalUrl.startsWith("/api/whatsapp/webhook") || req.originalUrl.startsWith("/api/integrations/shopify/webhooks/") || req.originalUrl.startsWith("/api/ads/webhook") || req.originalUrl.startsWith("/api/payments/razorpay/webhook")) {
            req.rawBody = Buffer.from(buffer);
        }
    }
}));


// Parse cookies

app.use(cookieParser());


// Configure CORS

app.use(
    cors({
        origin: config.frontendUrls,
        credentials: true
    })
);

app.use(createOriginProtection({ frontendUrls: config.frontendUrls }));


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
app.use("/api/campaign-tracking", campaignTracking);
app.use("/api/contacts", contacts);
app.use("/api/team", team);
app.use("/api/analytics", analytics);
app.use("/api/integrations", integrations);
app.use("/api/forms", leadForms);
app.use("/api/ads", metaAds);
app.use("/api/payments", payments);
app.use("/api/canned-responses", cannedResponses);
app.use("/api/notifications", notifications);
app.use((req, res) => res.status(404).json({ success: false, message: "API endpoint not found", requestId: req.requestId }));
app.use(errorMiddleware);
export default app;
