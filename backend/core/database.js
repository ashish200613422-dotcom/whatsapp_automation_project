import dns from "node:dns";
import mongoose from "mongoose";
import config from "./config.js";

// MongoDB Atlas SRV records are resolved through Node's DNS resolver before
// the driver can connect. Use public resolvers to avoid broken OS DNS settings.
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const connection = mongoose.createConnection();

export const connectDatabase = async () => {
    if (connection.readyState === 1) return connection;
    if (connection.readyState === 2) return connection.asPromise();
    return connection.openUri(config.MONGO_URL, {
        serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS || 10_000),
    });
};

export const userDB = connection.useDb("user_database");

export const whatsappDB = connection.useDb("whatsapp_automation");



connection.on("error", (error) => {
    // Mongo driver error messages may include topology or connection details.
    console.error("MongoDB connection error:", error?.name || "UnknownError", error?.code || "");
});

export default connection;
