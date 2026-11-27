import test from "node:test";
import assert from "node:assert/strict";
import { csvCell } from "../utils/csv.js";
import { getMetaCampaignGraphApi } from "../services/metaCampaign.js";
import config from "../core/config.js";
import { isMetaEmbeddedSignupOrigin } from "../../frontend/src/lib/metaMessageOrigin.mjs";
import { createRateLimiter } from "../middleware/authRateLimiter.js";
import { createOriginProtection } from "../middleware/originProtection.js";
import { requireWorkspaceRoles } from "../middleware/workspaceRoles.js";

test("CSV serialization neutralizes formula-leading values, including leading whitespace", () => {
  for (const formula of ["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1)", "\t=1+1", "\r\n+1"]) {
    const cell = csvCell(formula);
    assert.equal(cell.startsWith("\"'"), true, `expected formula to be quoted as text: ${JSON.stringify(formula)}`);
  }
});

test("CSV serialization preserves ordinary values and escapes quotes", () => {
  assert.equal(csvCell('A "quoted" value'), '"A ""quoted"" value"');
  assert.equal(csvCell("regular text"), '"regular text"');
});

test("campaign sender uses the configured Meta Graph API version", () => {
  assert.equal(getMetaCampaignGraphApi(), `https://graph.facebook.com/${config.META_API_VERSION}`);
  assert.match(config.META_API_VERSION, /^v\d+\.\d+$/);
  assert.match(config.META_MARKETING_API_VERSION, /^v\d+\.\d+$/);
});

test("Meta signup origin validation rejects lookalike and insecure origins", () => {
  assert.equal(isMetaEmbeddedSignupOrigin("https://www.facebook.com"), true);
  assert.equal(isMetaEmbeddedSignupOrigin("https://web.facebook.com"), true);
  assert.equal(isMetaEmbeddedSignupOrigin("https://evilfacebook.com"), false);
  assert.equal(isMetaEmbeddedSignupOrigin("https://facebook.com.attacker.example"), false);
  assert.equal(isMetaEmbeddedSignupOrigin("http://www.facebook.com"), false);
});

test("authentication rate limiter throttles by IP and resets after its window", () => {
  let currentTime = 1_000;
  const limiter = createRateLimiter({ windowMs: 10_000, maxRequests: 2, now: () => currentTime });
  const responses = [];
  const invoke = (ip) => {
    const headers = {};
    const response = {
      setHeader(name, value) { headers[name] = value; },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; responses.push({ statusCode: this.statusCode, body, headers }); },
    };
    let continued = false;
    limiter({ ip }, response, () => { continued = true; });
    return { continued, response, headers };
  };
  assert.equal(invoke("192.0.2.1").continued, true);
  assert.equal(invoke("192.0.2.1").continued, true);
  const limited = invoke("192.0.2.1");
  assert.equal(limited.response.statusCode, 429);
  assert.equal(limited.headers["Retry-After"], "10");
  assert.equal(invoke("192.0.2.2").continued, true);
  currentTime += 10_001;
  assert.equal(invoke("192.0.2.1").continued, true);
  assert.equal(responses.length, 1);
});

test("origin protection accepts only explicitly trusted mutation origins", () => {
  const protect = createOriginProtection({ frontendUrl: "https://app.example.com/path" });
  const invoke = ({ origin, fetchSite, path = "/api/auth/login" } = {}) => {
    let statusCode = 200;
    let continued = false;
    const response = {
      status(code) { statusCode = code; return this; },
      json() { return this; },
    };
    const request = { method: "POST", path, get: (header) => header === "Origin" ? origin : fetchSite };
    protect(request, response, () => { continued = true; });
    return { statusCode, continued };
  };
  assert.deepEqual(invoke({ origin: "https://app.example.com" }), { statusCode: 200, continued: true });
  assert.equal(invoke().statusCode, 403);
  assert.equal(invoke({ origin: "https://app.example.com.attacker.test" }).statusCode, 403);
  assert.deepEqual(invoke({ origin: "https://app.example.com", fetchSite: "cross-site" }), { statusCode: 200, continued: true });
  const multiOriginProtect = createOriginProtection({ frontendUrls: ["https://app.example.com", "https://frontend-tunnel.example"] });
  let crossOriginContinued = false;
  multiOriginProtect({ method: "POST", path: "/api/auth/login", get: (header) => header === "Origin" ? "https://frontend-tunnel.example" : "cross-site" }, { status() { return this; }, json() { return this; } }, () => { crossOriginContinued = true; });
  assert.equal(crossOriginContinued, true);
});

test("origin protection permits provider webhooks and API-key integrations without browser origins", () => {
  const protect = createOriginProtection({ frontendUrl: "https://app.example.com" });
  for (const path of ["/api/whatsapp/webhook", "/api/ads/webhook", "/api/payments/razorpay/webhook", "/api/integrations/shopify/webhooks/store-id", "/api/integrations/v1/events/commerce"]) {
    let continued = false;
    protect({ method: "POST", path, get: () => undefined }, { status() { return this; }, json() { return this; } }, () => { continued = true; });
    assert.equal(continued, true, `${path} should be exempt from browser Origin checks`);
  }
});

test("workspace role middleware grants only roles explicitly listed by a route", () => {
  const managerOnly = requireWorkspaceRoles("owner", "admin", "manager");
  const invoke = (role) => {
    let statusCode = 200;
    let continued = false;
    const response = { status(code) { statusCode = code; return this; }, json() { return this; } };
    managerOnly({ user: { role } }, response, () => { continued = true; });
    return { statusCode, continued };
  };
  assert.deepEqual(invoke("manager"), { statusCode: 200, continued: true });
  assert.deepEqual(invoke("agent"), { statusCode: 403, continued: false });
  assert.deepEqual(invoke("analyst"), { statusCode: 403, continued: false });
});
