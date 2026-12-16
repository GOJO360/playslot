import { test } from "node:test";
import assert from "node:assert/strict";
import { searchDay } from "../../src/lib/availability/time.ts";

test("kal follows Karachi midnight even while the UTC date stays the same", () => {
  const before = new Date("2026-12-31T18:59:59Z");
  const after = new Date("2026-12-31T19:00:00Z");
  assert.equal(searchDay("kal", before), "2027-01-01");
  assert.equal(searchDay("Kal", after), "2027-01-02");
  assert.equal(searchDay("tomorrow", after), "2027-01-02");
  assert.equal(searchDay("aaj", after), "2027-01-01");
  assert.equal(searchDay("Saturday", after), "2027-01-02");
  assert.equal(searchDay("2027-02-29", after), null);
  assert.equal(searchDay("2026-12-31", after), null);
});
