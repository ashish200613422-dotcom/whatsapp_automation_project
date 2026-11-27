import http from "http";

import app from "./app.js";

import connection, { connectDatabase } from "./core/database.js";

import { initializeSocket } from "./core/socket.js";

import config from "./core/config.js";
import { validateConfig } from "./core/config.js";
import { encryptLegacyWhatsAppTokens } from "./services/whatsappAccount.js";

import {
  startWorkflowWorker,
} from "./workers/workflow.js";
import { startCampaignWorker } from "./workers/campaign.js";
import { startNotificationWorker } from "./workers/notifications.js";
import { startIntegrationWorker } from "./workers/integrations.js";
import { startCommerceWorker } from "./workers/commerce.js";


const server = http.createServer(app);


// Initialize Socket.IO

initializeSocket(server);


// Start server

const startServer = async () => {
    let startupStage = "configuration";
    try {
        validateConfig();
        startupStage = "database";
        await connectDatabase();

        startupStage = "token migration";
        const migratedTokens = await encryptLegacyWhatsAppTokens();
        if (migratedTokens) console.log(`Encrypted ${migratedTokens} stored WhatsApp token(s)`);

        console.log("MongoDB connected successfully");

        startupStage = "background workers";
        if (config.workersEnabled) {
            startWorkflowWorker();
            startCampaignWorker();
            startNotificationWorker();
            startIntegrationWorker();
            startCommerceWorker();
        } else {
            console.log("Background workers disabled by ENABLE_WORKERS=false");
        }

        startupStage = "HTTP listener";
        await new Promise((resolve, reject) => {
            server.once("error", reject);
            server.listen(config.port, config.host, () => {
                server.removeListener("error", reject);
                resolve();
            });
        });
        console.log(`Server running on ${config.host}:${config.port}`);
        console.log("Socket.IO server initialized successfully");

    } catch (error) {
        // Do not print error.message or the original error object: Mongo errors
        // can contain connection details. Keep the failure actionable and safe.
        const reason = startupStage === "database"
            ? "MongoDB connection failed. Check MONGO_URL, network access, and that MongoDB is running."
            : error?.code === "EADDRINUSE"
                ? `Port ${config.port} is already in use.`
                : error?.message?.startsWith("Missing required environment") || error?.message?.startsWith("META_") || error?.message?.startsWith("PORT") || error?.message?.startsWith("FRONTEND_URL") || error?.message?.startsWith("COOKIE_") || error?.message?.startsWith("TRUST_PROXY")
                    ? error.message
                    : `Startup failed (${error?.name || "Error"}${error?.code ? `, ${String(error.code)}` : ""}). Check server configuration and logs.`;
        console.error("Server startup failed:", reason);
        try { await connection.close(); } catch { /* already closed */ }
        process.exitCode = 1;
    }
};


startServer();
