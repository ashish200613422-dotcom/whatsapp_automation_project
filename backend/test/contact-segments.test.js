import test from "node:test";
import assert from "node:assert/strict";
import { buildSegmentFilter, getSegmentContactFilter, getScopedSegmentFilter } from "../utils/contactSegments.js";

const optedIn = { field: "optedIn", operator: "equals", value: true };
const vipTag = { field: "tags", operator: "contains", value: "vip" };

test("dynamic segments build AND and OR conditions", () => {
  assert.deepEqual(buildSegmentFilter([optedIn, vipTag], "and"), {
    $and: [{ optedIn: { $eq: true } }, { tags: { $in: ["vip"] } }],
  });
  assert.deepEqual(buildSegmentFilter([optedIn, vipTag], "or"), {
    $or: [{ optedIn: { $eq: true } }, { tags: { $in: ["vip"] } }],
  });
});

test("tag and custom attribute filters support text and comparison operators", () => {
  assert.deepEqual(buildSegmentFilter([{ field: "attributes.lifetime_value", operator: "gte", value: 100 }]), {
    "attributes.lifetime_value": { $gte: 100 },
  });
  assert.deepEqual(buildSegmentFilter([{ field: "attributes.region", operator: "contains", value: "north" }]), {
    "attributes.region": { $regex: "north", $options: "i" },
  });
  assert.deepEqual(buildSegmentFilter([{ field: "tags", operator: "contains", value: "vip" }]), {
    tags: { $in: ["vip"] },
  });
});

test("static segments retain fixed contact IDs and workspace scope", () => {
  const segment = { type: "static", contactIds: ["contact-a", "contact-b"] };
  assert.deepEqual(getSegmentContactFilter(segment), { _id: { $in: segment.contactIds } });
  assert.deepEqual(getScopedSegmentFilter("workspace-a", segment), {
    userId: "workspace-a",
    _id: { $in: segment.contactIds },
  });
});

test("legacy and dynamic segment filters are evaluated from current contact fields", () => {
  const segment = { conditions: [optedIn, vipTag], logic: "or" };
  assert.deepEqual(getSegmentContactFilter(segment), buildSegmentFilter(segment.conditions, "or"));
  assert.deepEqual(getSegmentContactFilter({ conditions: [optedIn] }), buildSegmentFilter([optedIn], "and"));
});

test("invalid segment logic, fields, and operators are rejected", () => {
  assert.throws(() => buildSegmentFilter([optedIn], "xor"), { statusCode: 400 });
  assert.throws(() => buildSegmentFilter([{ field: "password", operator: "equals", value: "x" }]), { statusCode: 400 });
  assert.throws(() => buildSegmentFilter([{ field: "name", operator: "$where", value: "x" }]), { statusCode: 400 });
});
