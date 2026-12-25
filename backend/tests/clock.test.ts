import assert from "node:assert/strict";
import { test } from "node:test";
import { getNow } from "../src/clock";

test("the real time is used when TEST_NOW is not set", () => {
  delete process.env.TEST_NOW;
  const before = Date.now();
  const now = getNow().getTime();
  assert.ok(before <= now && now <= Date.now());
});

test("TEST_NOW fixes the time", () => {
  process.env.TEST_NOW = "2026-12-11T15:05:00.000Z";
  assert.equal(getNow().toISOString(), "2026-12-11T15:05:00.000Z");
});
