import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import config from "../core/config.js";
import { authenticateSocketCookie, getSocketRooms } from "../core/socketAuth.js";

const cookieHeader = (token) => `theme=dark; access_token=${token}; other=value`;

test("Socket.IO accepts the existing email/password access-token cookie", () => {
    const token = jwt.sign({ sub: "member-password" }, config.JWT_SECRET, { expiresIn: "1h" });
    assert.equal(authenticateSocketCookie(cookieHeader(token)).sub, "member-password");
});

test("Socket.IO accepts the existing Google OAuth access-token cookie", () => {
    const token = jwt.sign({ sub: "member-google" }, config.JWT_SECRET, {
        expiresIn: "1h",
        issuer: "whatsapp-automation",
    });
    assert.equal(authenticateSocketCookie(cookieHeader(token)).sub, "member-google");
});

test("a still-valid cookie supports browser refresh and socket reconnection", () => {
    const token = jwt.sign({ sub: "member-refresh" }, config.JWT_SECRET, { expiresIn: "1h" });
    assert.equal(authenticateSocketCookie(cookieHeader(token)).sub, "member-refresh");
    assert.equal(authenticateSocketCookie(cookieHeader(token)).sub, "member-refresh");
});

test("expired and invalid JWTs are rejected with clear authentication errors", () => {
    const expired = jwt.sign({ sub: "member-expired", exp: Math.floor(Date.now() / 1000) - 1 }, config.JWT_SECRET);
    assert.throws(() => authenticateSocketCookie(cookieHeader(expired)), { message: "Authentication expired" });
    assert.throws(() => authenticateSocketCookie(cookieHeader("not-a-jwt")), { message: "Invalid authentication" });
});

test("logged-out handshakes without the HTTP-only cookie are rejected", () => {
    assert.throws(() => authenticateSocketCookie("theme=dark"), { message: "Authentication required" });
});

test("workspace and member rooms remain scoped to their authenticated IDs", () => {
    assert.deepEqual(getSocketRooms({ workspaceId: "workspace-a", memberId: "member-a" }), [
        "user:workspace-a",
        "member:member-a",
    ]);
    assert.notDeepEqual(
        getSocketRooms({ workspaceId: "workspace-a", memberId: "member-a" }),
        getSocketRooms({ workspaceId: "workspace-b", memberId: "member-b" }),
    );
});
