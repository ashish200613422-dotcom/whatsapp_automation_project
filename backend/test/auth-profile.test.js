import test from "node:test";
import assert from "node:assert/strict";
import { updateCurrentUser } from "../services/auth.js";

const member = {
  _id: "member-1",
  name: "Before Name",
  email: "member@example.com",
  password: "must-not-be-selected",
  profilePicture: "https://example.com/avatar.png",
  workspaceRole: "owner",
  async save() { this.saved = true; },
};

const modelFor = (record) => ({
  findById(id) {
    const found = id === record._id ? record : null;
    return {
      select(fields) {
        if (!found) return Promise.resolve(null);
        const safeUser = Object.fromEntries(fields.split(/\s+/).map((field) => [field, found[field]]));
        return Promise.resolve(safeUser);
      },
      then(resolve, reject) { return Promise.resolve(found).then(resolve, reject); },
    };
  },
});

test("authenticated profile update changes only the current user's name and returns safe profile fields", async () => {
  const currentMember = { ...member, async save() { this.saved = true; } };
  const updated = await updateCurrentUser(currentMember._id, { name: "  Updated Name  ", email: "attacker@example.com", workspaceRole: "owner" }, modelFor(currentMember));

  assert.equal(currentMember.name, "Updated Name");
  assert.equal(currentMember.email, "member@example.com");
  assert.equal(currentMember.saved, true);
  assert.equal(updated.name, "Updated Name");
  assert.equal(updated.email, "member@example.com");
  assert.equal(updated.profilePicture, "https://example.com/avatar.png");
  assert.equal(updated.password, undefined);
});

test("profile update rejects empty or overlong names", async () => {
  const currentMember = { ...member, async save() { this.saved = true; } };
  const model = modelFor(currentMember);
  await assert.rejects(updateCurrentUser(currentMember._id, { name: "  " }, model), { statusCode: 400 });
  await assert.rejects(updateCurrentUser(currentMember._id, { name: "a".repeat(101) }, model), { statusCode: 400 });
  assert.equal(currentMember.saved, undefined);
});

test("profile update cannot modify a different or missing member", async () => {
  const currentMember = { ...member, async save() { this.saved = true; } };
  await assert.rejects(updateCurrentUser("someone-else", { name: "Changed" }, modelFor(currentMember)), { statusCode: 404 });
  assert.equal(currentMember.name, "Before Name");
});
