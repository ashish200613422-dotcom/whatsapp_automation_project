import dns from "node:dns";
dns.setServers(["8.8.8.8"]);

import mongoose from "mongoose";
import "./config.js";

const connection = mongoose.createConnection(
    process.env.MONGO_URL
);

export const userDB = connection.useDb("user_database");

export const whatsappDB = connection.useDb("whatsapp_automation");



connection.on("connected", () => {
    console.log("MongoDB connected successfully");
});

export default connection;