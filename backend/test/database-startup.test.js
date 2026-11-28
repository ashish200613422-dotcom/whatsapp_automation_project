import dns from "node:dns";
import test from "node:test";
import assert from "node:assert/strict";
import connection from "../core/database.js";

test("importing application models does not connect to the configured MongoDB", () => {
  assert.equal(connection.readyState, 0);
});

test("MongoDB SRV resolution uses the configured public DNS resolvers", () => {
  assert.deepEqual(dns.getServers(), ["8.8.8.8", "8.8.4.4"]);
});
