import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createConnection, createServer, connect as connectTcp } from "node:net";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const mongodBinary = process.env.MONGOD_BINARY;

const getFreePort = async () => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
};

const waitForMongo = async (port, child) => {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error(`Isolated mongod exited with code ${child.exitCode}`);
    try {
      await new Promise((resolve, reject) => {
        const socket = connectTcp(port, "127.0.0.1");
        socket.once("connect", () => { socket.destroy(); resolve(); });
        socket.once("error", reject);
      });
      return;
    } catch {
      await delay(100);
    }
  }
  throw new Error("Timed out waiting for isolated mongod");
};

test("WhatsApp webhook and onboarding regressions use isolated MongoDB and mocked Meta", {
  skip: !mongodBinary && "Set MONGOD_BINARY to run isolated MongoDB integration regressions",
}, async (t) => {
  const tempDirectory = await mkdtemp(path.join(tmpdir(), "loopline-whatsapp-regressions-"));
  const dbPath = path.join(tempDirectory, "db");
  await mkdir(dbPath);
  const mongoPort = await getFreePort();
  const appSecret = randomBytes(32).toString("hex");
  const encryptionKey = randomBytes(32).toString("base64");
  const frontendUrl = "http://127.0.0.1:3199";
  const mongoUrl = `mongodb://127.0.0.1:${mongoPort}/loopline_regression?directConnection=true`;

  Object.assign(process.env, {
    MONGO_URL: mongoUrl,
    JWT_SECRET: randomBytes(48).toString("hex"),
    META_APP_ID: "synthetic-test-app",
    META_APP_SECRET: appSecret,
    META_API_VERSION: "v26.0",
    META_TOKEN_ENCRYPTION_KEY: encryptionKey,
    WEBHOOK_VERIFY_TOKEN: "synthetic-webhook-verify-token",
    FRONTEND_URL: frontendUrl,
    NODE_ENV: "test",
    googleClientId: "synthetic.apps.example.test",
    googleClientSecret: "synthetic-google-client-secret",
    googleCallbackUrl: "http://127.0.0.1:5100/api/auth/google/callback",
  });

  const mongo = spawn(mongodBinary, [
    "--dbpath", dbPath,
    "--port", String(mongoPort),
    "--bind_ip", "127.0.0.1",
    "--storageEngine", "wiredTiger",
    "--logpath", path.join(tempDirectory, "mongod.log"),
  ], { stdio: "ignore" });

  let appServer;
  let databaseConnection;
  let originalAxiosGet;
  let originalAxiosPost;

  try {
    await waitForMongo(mongoPort, mongo);

    const axiosModule = await import("axios");
    const axios = axiosModule.default;
    originalAxiosGet = axios.get;
    originalAxiosPost = axios.post;
    let failProviderRequest = false;
    const outboundRequests = [];
    const metaRequests = [];
    axios.get = async (url) => {
      metaRequests.push({ method: "GET", url });
      if (failProviderRequest) throw new Error("Synthetic provider failure containing private token data");
      if (url.endsWith("/oauth/access_token")) {
        return { data: { access_token: "synthetic-access-token", expires_in: 3600 } };
      }
      if (url.endsWith("/phone_numbers")) {
        const wabaId = url.split("/").at(-2);
        const phoneNumberId = wabaId === "waba-test-b" ? "phone-test-b" : "phone-test-a";
        return { data: { data: [{ id: phoneNumberId, display_phone_number: "+15555550100" }] } };
      }
      if (url.endsWith("/waba-test-a") || url.endsWith("/waba-test-b")) {
        return { data: { id: url.split("/").at(-1), name: "Synthetic WABA" } };
      }
      throw new Error("Unexpected mocked Meta GET request");
    };
    axios.post = async (url, body) => {
      metaRequests.push({ method: "POST", url });
      if (url.endsWith("/subscribed_apps")) return { data: { success: true } };
      if (url.endsWith("/messages")) {
        outboundRequests.push({ url, body });
        return { data: { messages: [{ id: `wamid.outbound-${outboundRequests.length}` }] } };
      }
      throw new Error("Unexpected mocked Meta POST request");
    };

    const [{ default: app }, database] = await Promise.all([
      import("../app.js"),
      import("../core/database.js"),
    ]);
    databaseConnection = database.default;
    await database.connectDatabase();
    appServer = app.listen(0, "127.0.0.1");
    await once(appServer, "listening");
    const apiBase = `http://127.0.0.1:${appServer.address().port}`;

    const request = async (method, route, { body, cookie } = {}) => {
      const response = await fetch(`${apiBase}${route}`, {
        method,
        headers: {
          ...(body === undefined ? {} : { "content-type": "application/json", origin: frontendUrl }),
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const responseText = await response.text();
      let responseBody;
      try { responseBody = JSON.parse(responseText); } catch { responseBody = responseText; }
      return { status: response.status, body: responseBody, headers: response.headers };
    };

    const accountId = randomUUID().replaceAll("-", "").slice(0, 20);
    const registration = await request("POST", "/api/auth/register", {
      body: {
        name: "Regression Test Owner",
        username: `wa_reg_${accountId}`,
        email: `wa-reg-${accountId}@example.test`,
        password: "RegressionPass123!",
      },
    });
    assert.equal(registration.status, 201);
    const cookie = registration.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie, "registration should issue the existing HttpOnly cookie");
    const workspaceId = registration.body.user.id;

    const { default: WhatsAppAccount } = await import("../models/whatsappAccount.js");
    const { default: Contact } = await import("../models/contacts.js");
    const { default: Conversation } = await import("../models/conversation.js");
    const { default: Message } = await import("../models/message.js");

    const webhookFixture = async ({ suffix, phone, profileName }) => {
      const wabaId = `waba-${suffix}`;
      const phoneNumberId = `phone-${suffix}`;
      const { encryptToken } = await import("../utils/tokenEncryption.js");
      await WhatsAppAccount.create({
        userId: workspaceId,
        wabaId,
        phoneNumberId,
        accessToken: encryptToken("synthetic-access-token"),
        status: "CONNECTED",
      });
      const body = {
        object: "whatsapp_business_account",
        entry: [{
          id: wabaId,
          changes: [{
            field: "messages",
            value: {
              metadata: { phone_number_id: phoneNumberId },
              contacts: profileName === undefined ? [] : [{ wa_id: phone, profile: { name: profileName } }],
              messages: [{
                from: phone,
                id: `wamid.${suffix}`,
                timestamp: String(Math.floor(Date.now() / 1000)),
                type: "text",
                text: { body: `message ${suffix}` },
              }],
            },
          }],
        }],
      };
      const rawBody = JSON.stringify(body);
      const signature = `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
      const response = await fetch(`${apiBase}/api/whatsapp/webhook`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": signature },
        body: rawBody,
      });
      return { body, status: response.status };
    };

    await t.test("Meta webhook verification returns the challenge only for the configured verify token", async () => {
      const challenge = await fetch(`${apiBase}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=synthetic-webhook-verify-token&hub.challenge=phase3a-check`);
      assert.equal(challenge.status, 200);
      assert.equal(await challenge.text(), "phase3a-check");
      const invalid = await fetch(`${apiBase}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong-token&hub.challenge=phase3a-check`);
      assert.equal(invalid.status, 403);
    });

    await t.test("unsigned or invalidly signed webhook payloads are rejected", async () => {
      const response = await fetch(`${apiBase}/api/whatsapp/webhook`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-hub-signature-256": "sha256=invalid" },
        body: JSON.stringify({ object: "whatsapp_business_account", entry: [] }),
      });
      assert.equal(response.status, 401);
    });

    await t.test("new contact with profile name persists message and conversation", async () => {
      const { status } = await webhookFixture({ suffix: "new-named", phone: "15555550001", profileName: "New Profile Name" });
      assert.equal(status, 200);
      const contact = await Contact.findOne({ userId: workspaceId, phone: "15555550001" });
      const conversation = await Conversation.findOne({ userId: workspaceId, customerPhone: "15555550001" });
      const message = await Message.findOne({ whatsappMessageId: "wamid.new-named" });
      assert.equal(contact.name, "New Profile Name");
      assert.equal(conversation.customerName, "New Profile Name");
      assert.equal(message.text, "message new-named");
      assert.equal(String(message.conversationId), String(conversation._id));
    });

    await t.test("existing contact name is updated by a supplied profile name", async () => {
      await Contact.create({ userId: workspaceId, phone: "15555550002", name: "Previous Name", source: "manual" });
      const { status } = await webhookFixture({ suffix: "existing-named", phone: "15555550002", profileName: "Updated Profile Name" });
      assert.equal(status, 200);
      const contact = await Contact.findOne({ userId: workspaceId, phone: "15555550002" });
      assert.equal(contact.name, "Updated Profile Name");
      assert.equal(await Contact.countDocuments({ userId: workspaceId, phone: "15555550002" }), 1);
    });

    await t.test("new contact without profile name uses the empty-name fallback", async () => {
      const { status } = await webhookFixture({ suffix: "new-unnamed", phone: "15555550003" });
      assert.equal(status, 200);
      const contact = await Contact.findOne({ userId: workspaceId, phone: "15555550003" });
      assert.equal(contact.name, "");
      assert.ok(await Message.exists({ whatsappMessageId: "wamid.new-unnamed" }));
      assert.ok(await Conversation.exists({ userId: workspaceId, customerPhone: "15555550003" }));
    });

    await t.test("existing contact name is preserved when profile name is absent", async () => {
      await Contact.create({ userId: workspaceId, phone: "15555550004", name: "Keep This Name", source: "manual" });
      const { status } = await webhookFixture({ suffix: "existing-unnamed", phone: "15555550004" });
      assert.equal(status, 200);
      const contact = await Contact.findOne({ userId: workspaceId, phone: "15555550004" });
      assert.equal(contact.name, "Keep This Name");
      assert.equal(await Contact.countDocuments({ userId: workspaceId, phone: "15555550004" }), 1);
    });

    await t.test("duplicate signed webhook delivery does not duplicate contact, conversation, or message", async () => {
      const fixture = await webhookFixture({ suffix: "duplicate", phone: "15555550005", profileName: "Duplicate Contact" });
      const duplicate = await fetch(`${apiBase}/api/whatsapp/webhook`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(JSON.stringify(fixture.body)).digest("hex")}`,
        },
        body: JSON.stringify(fixture.body),
      });
      assert.equal(fixture.status, 200);
      assert.equal(duplicate.status, 200);
      assert.equal(await Contact.countDocuments({ userId: workspaceId, phone: "15555550005" }), 1);
      assert.equal(await Conversation.countDocuments({ userId: workspaceId, customerPhone: "15555550005" }), 1);
      assert.equal(await Message.countDocuments({ whatsappMessageId: "wamid.duplicate" }), 1);
      const conversation = await Conversation.findOne({ userId: workspaceId, customerPhone: "15555550005" });
      assert.equal(conversation.unreadCount, 1);
    });

    await t.test("onboarding accepts associated phones and rejects invalid or cross-WABA phone IDs", async () => {
      const valid = await request("POST", "/api/whatsapp/onboard", {
        cookie,
        body: { code: "synthetic-code", wabaId: "waba-test-a", phoneNumberId: "phone-test-a" },
      });
      assert.equal(valid.status, 200);
      assert.equal(valid.body.account.phoneNumberId, "phone-test-a");
      assert.equal(valid.body.account.accessToken, undefined);
      assert.ok(metaRequests.some(({ method, url }) => method === "GET" && url.endsWith("/v26.0/oauth/access_token")));
      assert.ok(metaRequests.some(({ method, url }) => method === "GET" && url.endsWith("/v26.0/waba-test-a/phone_numbers")));
      assert.ok(metaRequests.some(({ method, url }) => method === "GET" && url.endsWith("/v26.0/waba-test-a")));
      assert.ok(metaRequests.some(({ method, url }) => method === "POST" && url.endsWith("/v26.0/waba-test-a/subscribed_apps")));
      const storedAccount = await WhatsAppAccount.findOne({ userId: workspaceId, wabaId: "waba-test-a" }).select("+accessToken");
      assert.match(storedAccount.accessToken, /^enc:v1:/);
      const listedAccounts = await request("GET", "/api/whatsapp/accounts", { cookie });
      assert.equal(listedAccounts.status, 200);
      assert.equal(listedAccounts.body.accounts[0].accessToken, undefined);

      for (const phoneNumberId of ["not-associated", "phone-test-b"]) {
        const invalid = await request("POST", "/api/whatsapp/onboard", {
          cookie,
          body: { code: "synthetic-code", wabaId: "waba-test-a", phoneNumberId },
        });
        assert.equal(invalid.status, 400);
        assert.equal(invalid.body.message, "Selected phone number does not belong to this WhatsApp Business Account");
        assert.doesNotMatch(JSON.stringify(invalid.body), /synthetic-access-token|private token/i);
      }
    });

    await t.test("unexpected Meta provider errors return safe 502 responses", async () => {
      failProviderRequest = true;
      try {
        const response = await request("POST", "/api/whatsapp/onboard", {
          cookie,
          body: { code: "synthetic-code", wabaId: "waba-test-a", phoneNumberId: "phone-test-a" },
        });
        assert.equal(response.status, 502);
        assert.equal(response.body.message, "Unable to connect the WhatsApp account right now. Please try again.");
        assert.doesNotMatch(JSON.stringify(response.body), /private token data|synthetic-access-token/i);
      } finally {
        failProviderRequest = false;
      }
    });

    await t.test("free-form inbox messages send only inside the customer service window", async () => {
      const recentConversation = await Conversation.findOne({ userId: workspaceId, customerPhone: "15555550001" });
      const allowed = await request("POST", "/api/messages/send", {
        cookie,
        body: { conversationId: String(recentConversation._id), message: "A safe mocked reply" },
      });
      assert.equal(allowed.status, 201);
      assert.equal(outboundRequests.length, 1);
      assert.equal(outboundRequests[0].body.to, "15555550001");

      const closedConversation = await Conversation.findOne({ userId: workspaceId, customerPhone: "15555550002" });
      closedConversation.customerLastMessageAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
      await closedConversation.save();
      const rejected = await request("POST", "/api/messages/send", {
        cookie,
        body: { conversationId: String(closedConversation._id), message: "Must not reach Meta" },
      });
      assert.equal(rejected.status, 409);
      assert.match(rejected.body.message, /24-hour customer service window/i);
      assert.equal(outboundRequests.length, 1, "rejected sends must not call the provider");
      const { sendMediaMessage } = await import("../services/message.js");
      await assert.rejects(
        sendMediaMessage({ userId: workspaceId, conversationId: closedConversation._id, caption: "must not upload", file: { mimetype: "image/png", size: 10, buffer: Buffer.from("test"), originalname: "test.png" } }),
        /24-hour customer service window/i
      );
      assert.equal(outboundRequests.length, 1, "out-of-window media must not reach the provider");
    });

    await t.test("delivery, read, and failed receipts update the persisted outbound message", async () => {
      const conversation = await Conversation.findOne({ userId: workspaceId, customerPhone: "15555550001" });
      const outbound = await Message.create({
        conversationId: conversation._id,
        userId: workspaceId,
        whatsappMessageId: "wamid.status-lifecycle",
        sender: "business",
        messageType: "text",
        text: "status fixture",
        status: "sent",
      });
      const statusBody = (status, errors = []) => ({
        object: "whatsapp_business_account",
        entry: [{ changes: [{ field: "messages", value: {
          metadata: { phone_number_id: conversation.phoneNumberId },
          statuses: [{ id: outbound.whatsappMessageId, status, timestamp: String(Math.floor(Date.now() / 1000)), errors }],
        } }] }],
      });
      const postSignedStatus = async (status, errors) => {
        const rawBody = JSON.stringify(statusBody(status, errors));
        return fetch(`${apiBase}/api/whatsapp/webhook`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-hub-signature-256": `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`,
          },
          body: rawBody,
        });
      };

      assert.equal((await postSignedStatus("delivered")).status, 200);
      assert.equal((await Message.findById(outbound._id)).status, "delivered");
      assert.equal((await postSignedStatus("read")).status, 200);
      assert.equal((await Message.findById(outbound._id)).status, "read");
      assert.equal((await postSignedStatus("failed", [{ code: 131000, title: "Synthetic failure" }])).status, 200);
      const failed = await Message.findById(outbound._id);
      assert.equal(failed.status, "failed");
      assert.match(failed.error, /Synthetic failure/);
    });
  } finally {
    if (appServer?.listening) await new Promise((resolve) => appServer.close(resolve));
    if (originalAxiosGet) {
      const axios = (await import("axios")).default;
      axios.get = originalAxiosGet;
      axios.post = originalAxiosPost;
    }
    if (databaseConnection) await databaseConnection.close().catch(() => {});
    mongo.kill();
    await delay(100);
    await rm(tempDirectory, { recursive: true, force: true });
  }
});
