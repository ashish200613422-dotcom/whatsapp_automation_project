import crypto from "node:crypto";
import dns from "node:dns/promises";
import https from "node:https";
import net from "node:net";
import { decryptToken } from "../utils/tokenEncryption.js";

const isPublicIpv4 = (address) => {
  const octets = address.split(".").map(Number);
  const [a, b, c] = octets;
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 0 && c === 2))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
};

const ipv6Value = (address) => {
  let value = address.toLowerCase().split("%")[0];
  if (value.includes(".")) {
    const splitAt = value.lastIndexOf(":");
    const octets = value.slice(splitAt + 1).split(".").map(Number);
    if (octets.length !== 4) return null;
    value = `${value.slice(0, splitAt)}:${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null;
  const groups = [...left, ...Array(missing).fill("0"), ...right];
  if (groups.length !== 8 || groups.some((part) => !/^[\da-f]{1,4}$/.test(part))) return null;
  return groups.reduce((result, part) => (result << 16n) | BigInt(`0x${part}`), 0n);
};

const isPublicAddress = (address) => {
  const family = net.isIP(address);
  if (family === 4) return isPublicIpv4(address);
  if (family !== 6) return false;
  const value = ipv6Value(address);
  if (value === null || (value >> 125n) !== 1n) return false; // Global unicast 2000::/3 only.
  if ((value >> 96n) === 0x20010db8n || (value >> 96n) === 0x20010000n) return false;
  if ((value >> 112n) === 0x2002n) return false; // 6to4 can tunnel to private IPv4 targets.
  return true;
};

const resolvePublicAddress = async (hostname) => {
  const family = net.isIP(hostname);
  let records;
  try {
    records = family ? [{ address: hostname, family }] : await dns.lookup(hostname, { all: true, verbatim: true });
  } catch (error) {
    if (["EAI_AGAIN", "ENOTFOUND"].includes(error.code)) error.retryable = true;
    throw error;
  }
  if (!records.length || records.some(({ address }) => !isPublicAddress(address))) {
    throw Object.assign(new Error("Webhook host must resolve only to public IP addresses"), { retryable: false });
  }
  return records[0];
};

export const sendSignedWebhook = async ({ url: urlText, signingSecretEncrypted, payload, idempotencyKey, timeoutSeconds = 15 }) => {
  const url = new URL(urlText);
  if (url.protocol !== "https:" || (url.port && url.port !== "443")) throw Object.assign(new Error("Webhook URL must use HTTPS on port 443"), { retryable: false });
  const resolved = await resolvePublicAddress(url.hostname);
  const body = JSON.stringify(payload);
  const secret = decryptToken(signingSecretEncrypted);
  const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");

  return new Promise((resolve, reject) => {
    const request = https.request(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "X-Loopline-Signature": `sha256=${signature}`,
        "Idempotency-Key": idempotencyKey,
      },
      timeout: timeoutSeconds * 1000,
      maxHeaderSize: 16 * 1024,
      lookup(_hostname, options, callback) {
        if (options?.all) callback(null, [resolved]);
        else callback(null, resolved.address, resolved.family);
      },
    }, (response) => {
      let responseBytes = 0;
      response.on("data", (chunk) => {
        responseBytes += chunk.length;
        if (responseBytes > 32 * 1024) response.destroy(Object.assign(new Error("Webhook response exceeded the 32 KB limit"), { ambiguous: true }));
      });
      response.on("end", () => {
        const statusCode = response.statusCode || 0;
        if (statusCode >= 200 && statusCode < 300) return resolve({ statusCode, idempotencyKey });
        const error = Object.assign(new Error(`Webhook endpoint returned HTTP ${statusCode}`), {
          retryable: statusCode === 429,
          ambiguous: statusCode >= 500,
          statusCode,
        });
        reject(error);
      });
      response.on("error", (error) => reject(Object.assign(error, { ambiguous: true })));
    });
    request.on("timeout", () => request.destroy(Object.assign(new Error("Webhook request timed out"), { ambiguous: Boolean(request.socket?.remoteAddress) })));
    request.on("error", (error) => reject(Object.assign(error, { ambiguous: error.ambiguous ?? Boolean(request.socket?.remoteAddress) })));
    request.end(body);
  });
};

export const sendWorkflowWebhook = async ({ step, workflow, run, stepIndex }) => {
  return sendSignedWebhook({
    url: step.webhookUrl,
    signingSecretEncrypted: step.webhookSecretEncrypted,
    idempotencyKey: `workflow:${run._id}:step:${stepIndex}`,
    timeoutSeconds: step.timeoutSeconds || 30,
    payload: {
    event: "workflow.action",
    workflowId: String(workflow._id),
    runId: String(run._id),
    stepIndex,
    trigger: { type: run.triggerEventType || "message", eventData: run.eventData || null },
    customer: { phone: run.customerNumber },
    messageText: run.messageText || "",
    },
  });
};
