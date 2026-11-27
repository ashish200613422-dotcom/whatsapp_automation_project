import test from "node:test";
import assert from "node:assert/strict";
import connection from "../core/database.js";

test("importing application models does not connect to the configured MongoDB", () => {
  assert.equal(connection.readyState, 0);
});
