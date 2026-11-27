import crypto from "node:crypto";
import config from "../core/config.js";

const key = () => {
  if (!config.META_TOKEN_ENCRYPTION_KEY) throw new Error("META_TOKEN_ENCRYPTION_KEY is required to access WhatsApp credentials");
  const value = Buffer.from(config.META_TOKEN_ENCRYPTION_KEY, "base64");
  if (value.length !== 32) throw new Error("META_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return value;
};

export const encryptToken = (token) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
};

export const decryptToken = (value) => {
  if (!value?.startsWith("enc:v1:")) return value; // legacy records are migrated on read
  const [, , ivText, tagText, encryptedText] = value.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64")), decipher.final()]).toString("utf8");
};
