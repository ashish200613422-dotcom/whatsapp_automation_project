import mongoose from "mongoose";
import env from "./config.js";

const whatsappDB = mongoose.createConnection(env.MONGO_URL, {
    dbName: "whatsapp_automation"
});

const userDB = mongoose.createConnection(env.MONGO_URL, {
    dbName: "user_database"
});

async function connectDatabase() {
    try {
        await whatsappDB.asPromise();
        console.log("WhatsApp database connected successfully");

        await userDB.asPromise();
        console.log("User database connected successfully");
    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        throw error;
    }
}

export { whatsappDB, userDB, connectDatabase };