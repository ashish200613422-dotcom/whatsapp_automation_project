import "dotenv/config";

const MONGO_URL = process.env.MONGO_URL;
const JWT_SECRET = process.env.JWT_SECRET;
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const WHATSAPP_BUSINESS_ACCOUNT_ID = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID;
const META_APP_SECRET = process.env.META_APP_SECRET;
const META_API_VERSION = process.env.META_API_VERSION;
const frontendUrl = process.env.FRONTEND_URL
const nodeEnv = process.env.NODE_ENV || "development";


const config = {
MONGO_URL,
JWT_SECRET,
WHATSAPP_ACCESS_TOKEN,
WHATSAPP_PHONE_NUMBER_ID,
WHATSAPP_BUSINESS_ACCOUNT_ID,
META_APP_SECRET,
META_API_VERSION,
frontendUrl,
nodeEnv
};

export default config;