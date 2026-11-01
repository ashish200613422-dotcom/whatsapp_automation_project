import "dotenv/config";

const config = {
port: process.env.PORT || 5000,

MONGO_URL: process.env.MONGO_URL,

JWT_SECRET: process.env.JWT_SECRET,

META_API_VERSION: process.env.META_API_VERSION,
META_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN,
META_APP_SECRET: process.env.META_APP_SECRET,
META_APP_ID: process.env.META_APP_ID,
WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
WHATSAPP_BUSINESS_ACCOUNT_ID: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,

webhookVerifyToken: process.env.WEBHOOK_VERIFY_TOKEN,

frontendUrl: process.env.FRONTEND_URL,
nodeEnv: process.env.NODE_ENV || "development",

googleClientId: process.env.googleClientId,
googleClientSecret: process.env.googleClientSecret,
googleCallbackUrl: process.env.googleCallbackUrl
};

export default config;