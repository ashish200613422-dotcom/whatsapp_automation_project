import "dotenv/config";

const parseOrigins = (value) => String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
        let url;
        try { url = new URL(item); } catch { throw new Error("FRONTEND_URL must contain absolute origins separated by commas"); }
        if (!/^https?:$/.test(url.protocol) || url.origin !== item.replace(/\/$/, "")) {
            throw new Error("Each FRONTEND_URL entry must be an origin without a path");
        }
        return url.origin;
    });

const frontendUrls = parseOrigins(process.env.FRONTEND_URL);
const sameSite = String(process.env.COOKIE_SAME_SITE || "lax").toLowerCase();
const cookieSecure = String(process.env.COOKIE_SECURE || (process.env.NODE_ENV === "production" ? "true" : "false")).toLowerCase() === "true";
if (!["lax", "strict", "none"].includes(sameSite)) throw new Error("COOKIE_SAME_SITE must be lax, strict, or none");
if (sameSite === "none" && !cookieSecure) throw new Error("COOKIE_SAME_SITE=none requires COOKIE_SECURE=true");

const normalizeMetaApiVersion = (value, fallback) => {
const version = String(value || fallback).trim();
return version.startsWith("v") ? version : `v${version}`;
};

const config = {
port: Number(process.env.PORT || 5000),
host: process.env.BIND_HOST || "127.0.0.1",

MONGO_URL: process.env.MONGO_URL,

JWT_SECRET: process.env.JWT_SECRET,

META_API_VERSION: normalizeMetaApiVersion(process.env.META_API_VERSION, "v26.0"),
META_MARKETING_API_VERSION: normalizeMetaApiVersion(process.env.META_MARKETING_API_VERSION, "v25.0"),
META_ACCESS_TOKEN: process.env.META_ACCESS_TOKEN,
META_APP_SECRET: process.env.META_APP_SECRET,
// Keep the legacy key name working for existing deployments while documenting
// META_TOKEN_ENCRYPTION_KEY as the canonical setting.
META_TOKEN_ENCRYPTION_KEY: process.env.META_TOKEN_ENCRYPTION_KEY || process.env.APP_ENCRYPTION_KEY,
META_APP_ID: process.env.META_APP_ID,
META_ADS_REDIRECT_URI: process.env.META_ADS_REDIRECT_URI || "",
RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || "",
RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || "",
RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || "",
WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID,
WHATSAPP_BUSINESS_ACCOUNT_ID: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID,

webhookVerifyToken: process.env.WEBHOOK_VERIFY_TOKEN,

frontendUrl: frontendUrls[0] || "",
frontendUrls,
cookieSameSite: sameSite,
cookieSecure,
trustProxy: process.env.TRUST_PROXY === "true" ? 1 : (process.env.TRUST_PROXY === "false" || !process.env.TRUST_PROXY ? false : Number(process.env.TRUST_PROXY)),
workersEnabled: String(process.env.ENABLE_WORKERS || "true").toLowerCase() !== "false",
nodeEnv: process.env.NODE_ENV || "development",

googleClientId: process.env.GOOGLE_CLIENT_ID || process.env.googleClientId,
googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || process.env.googleClientSecret,
googleCallbackUrl: process.env.GOOGLE_CALLBACK_URL || process.env.googleCallbackUrl || "http://localhost:5000/api/auth/google/callback",
googleCallbackUrlConfigured: Boolean(process.env.GOOGLE_CALLBACK_URL || process.env.googleCallbackUrl),

smtpHost: process.env.SMTP_HOST || "",
smtpPort: Number(process.env.SMTP_PORT || 587),
smtpSecure: String(process.env.SMTP_SECURE || "false").toLowerCase() === "true",
smtpUser: process.env.SMTP_USER || "",
smtpPassword: process.env.SMTP_PASSWORD || "",
smtpFrom: process.env.SMTP_FROM || "",
};

export const validateConfig = () => {
const required = [
    ["MONGO_URL", config.MONGO_URL],
    ["JWT_SECRET", config.JWT_SECRET],
    ["FRONTEND_URL", config.frontendUrl],
    ["META_APP_ID", config.META_APP_ID],
    ["META_APP_SECRET", config.META_APP_SECRET],
    ["META_TOKEN_ENCRYPTION_KEY", config.META_TOKEN_ENCRYPTION_KEY],
    ["WEBHOOK_VERIFY_TOKEN", config.webhookVerifyToken],
];
const missing = required.filter(([, value]) => !value).map(([name]) => name);
if (missing.length) throw new Error(`Missing required environment configuration: ${missing.join(", ")}`);
if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) throw new Error("PORT must be a valid TCP port");
if (!config.frontendUrls.length) throw new Error("FRONTEND_URL must contain at least one allowed browser origin");
if (config.nodeEnv === "production" && !config.cookieSecure) throw new Error("COOKIE_SECURE must be true in production");
if (config.trustProxy !== false && (!Number.isInteger(config.trustProxy) || config.trustProxy < 1)) throw new Error("TRUST_PROXY must be false or a positive hop count");
if (Boolean(config.googleClientId) !== Boolean(config.googleClientSecret)) throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together");
if (config.nodeEnv === "production" && config.googleClientId && !config.googleCallbackUrlConfigured) throw new Error("GOOGLE_CALLBACK_URL must be explicitly configured in production");
for (const [name, version] of [["META_API_VERSION", config.META_API_VERSION], ["META_MARKETING_API_VERSION", config.META_MARKETING_API_VERSION]]) {
    if (!/^v\d+\.\d+$/.test(version)) throw new Error(`${name} must use the format vXX.X`);
}
const tokenKey = Buffer.from(config.META_TOKEN_ENCRYPTION_KEY, "base64");
if (tokenKey.length !== 32) throw new Error("META_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
const smtpValues = [config.smtpHost, config.smtpUser, config.smtpPassword, config.smtpFrom];
if (smtpValues.some(Boolean)) {
    const missingSmtp = [["SMTP_HOST", config.smtpHost], ["SMTP_USER", config.smtpUser], ["SMTP_PASSWORD", config.smtpPassword], ["SMTP_FROM", config.smtpFrom]].filter(([, value]) => !value).map(([name]) => name);
    if (missingSmtp.length) throw new Error(`SMTP email is partially configured; also provide: ${missingSmtp.join(", ")}`);
    if (!Number.isInteger(config.smtpPort) || config.smtpPort < 1 || config.smtpPort > 65535) throw new Error("SMTP_PORT must be a valid TCP port");
}
const razorpayValues = [config.RAZORPAY_KEY_ID, config.RAZORPAY_KEY_SECRET, config.RAZORPAY_WEBHOOK_SECRET];
if (razorpayValues.some(Boolean) && razorpayValues.some((value) => !value)) throw new Error("Razorpay requires RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET together");
};

export const isEmailConfigured = () => Boolean(config.smtpHost && config.smtpUser && config.smtpPassword && config.smtpFrom);

export default config;
