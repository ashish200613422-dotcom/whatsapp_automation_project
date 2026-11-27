import test from "node:test";
import assert from "node:assert/strict";
import { findOrCreateGoogleUser, linkGoogleIdentity } from "../services/googleAuth.js";

const profile = (id, email, verified = true) => ({
    id,
    displayName: "Loopline Test User",
    emails: [{ value: email, verified }],
    _json: { email_verified: verified },
    photos: [],
});

class FakeUser {
    static records = [];
    static reset(records = []) { FakeUser.records = records; }
    static async findOne(query) { return FakeUser.records.find((user) => Object.entries(query).every(([key, value]) => user[key] === value)) || null; }
    static async findById(id) { return FakeUser.records.find((user) => user._id.toString() === id) || null; }
    constructor(values) { Object.assign(this, values); this._id = `user-${FakeUser.records.length + 1}`; this.memberStatus ||= "active"; }
    async save() { if (!FakeUser.records.includes(this)) FakeUser.records.push(this); }
}

test("new verified Google identity creates one owner account", async () => {
    FakeUser.reset();
    const user = await findOrCreateGoogleUser(profile("google-1", "new@example.com"), FakeUser);
    assert.equal(user.googleId, "google-1");
    assert.equal(user.workspaceId, user._id);
    assert.equal(user.workspaceRole, "owner");
    assert.equal(FakeUser.records.length, 1);
});

test("existing Google identity authenticates the original user", async () => {
    const existing = { _id: "user-old", googleId: "google-1", email: "old@example.com", workspaceId: "workspace-old" };
    FakeUser.reset([existing]);
    assert.equal(await findOrCreateGoogleUser(profile("google-1", "changed@example.com"), FakeUser), existing);
    assert.equal(FakeUser.records.length, 1);
});

test("password account links Google in place after authenticated linking", async () => {
    const existing = {
        _id: "user-password", email: "existing@example.com", password: "hashed", workspaceId: "workspace-keep",
        workspaceRole: "manager", memberStatus: "active", async save() { this.saved = true; },
    };
    FakeUser.reset([existing]);
    const linked = await linkGoogleIdentity({ memberId: "user-password", profile: profile("google-2", existing.email) }, FakeUser);
    assert.equal(linked, existing);
    assert.equal(existing.googleId, "google-2");
    assert.equal(existing.workspaceId, "workspace-keep");
    assert.equal(existing.workspaceRole, "manager");
    assert.equal(FakeUser.records.length, 1);
});

test("a Google identity linked to another user cannot be linked again", async () => {
    const owner = { _id: "owner", email: "owner@example.com", memberStatus: "active" };
    const other = { _id: "other", googleId: "google-3", email: "other@example.com" };
    FakeUser.reset([owner, other]);
    await assert.rejects(
        linkGoogleIdentity({ memberId: "owner", profile: profile("google-3", owner.email) }, FakeUser),
        { code: "GOOGLE_IDENTITY_ALREADY_LINKED" },
    );
    assert.equal(owner.googleId, undefined);
});

test("failed linking attempts reject unverified, mismatched, and unauthenticated identities", async () => {
    const user = { _id: "owner", email: "owner@example.com", memberStatus: "active" };
    FakeUser.reset([user]);
    await assert.rejects(linkGoogleIdentity({ memberId: "missing", profile: profile("google-4", user.email) }, FakeUser), { code: "GOOGLE_LINK_ACCOUNT_INVALID" });
    await assert.rejects(linkGoogleIdentity({ memberId: "owner", profile: profile("google-4", "other@example.com") }, FakeUser), { code: "GOOGLE_LINK_EMAIL_MISMATCH" });
    await assert.rejects(linkGoogleIdentity({ memberId: "owner", profile: profile("google-4", user.email, false) }, FakeUser), { code: "GOOGLE_EMAIL_UNVERIFIED" });
    assert.equal(user.googleId, undefined);
});

test("Google sign-in does not auto-merge a matching password account", async () => {
    const existing = { _id: "password-user", email: "same@example.com", password: "hashed" };
    FakeUser.reset([existing]);
    await assert.rejects(findOrCreateGoogleUser(profile("google-5", existing.email), FakeUser), { code: "GOOGLE_ACCOUNT_CONFLICT" });
    assert.equal(existing.googleId, undefined);
    assert.equal(FakeUser.records.length, 1);
});
