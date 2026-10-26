import mongoose from "mongoose";
import config from "./config.js";

if (!config.MONGO_URL) {
throw new Error("MONGO_URL is missing from the .env file");
}

const whatsappDB = mongoose.createConnection(config.MONGO_URL, {
dbName: "whatsapp_automation"
});

const userDB = mongoose.createConnection(config.MONGO_URL, {
dbName: "user_database"
});

async function connectDatabase() {
try {
await Promise.all([
whatsappDB.asPromise(),
userDB.asPromise()
]);

    console.log("WhatsApp database connected successfully");
    console.log("User database connected successfully");

} catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
}

}

export {
whatsappDB,
userDB,
connectDatabase
};
