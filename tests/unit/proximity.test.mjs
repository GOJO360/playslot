import { test } from "node:test";
import assert from "node:assert/strict";
import { distanceKm, rankDirectory, sameSport, directions, browseUrl } from "../../src/lib/availability/proximity.ts";

const base = { address: "Lahore", source_url: "https://example.test", coordinate_source_url: "https://example.test", verified_on: "2026-12-18" };
const venue = (slug, area, sports, latitude, longitude) => ({ ...base, slug, name: slug, area, sports, latitude, longitude });
const rows = [
  venue("far", "DHA", ["Padel"], 31.5, 74.4),
  venue("near", "DHA", ["Padel"], 31.41, 74.3),
  venue("unknown", "DHA", ["Padel"], null, null),
  venue("wrong-sport", "DHA", ["Badminton"], 31.401, 74.3),
  venue("other-area", "Valencia", ["Padel"], 31.4, 74.3)
];
test("distance is deterministic and unknown coordinates are last", () => {
  const origin = { latitude: 31.4, longitude: 74.3 };
  assert.equal(distanceKm(origin, origin), 0);
  assert.ok(Math.abs(distanceKm(origin, { latitude: 31.41, longitude: 74.3 }) - 1.112) < 0.01);
  const ranked = rankDirectory(rows, "Padel", "DHA", origin);
  assert.deepEqual(ranked.map(v => v.slug), ["near", "far", "unknown"]);
  assert.equal(ranked[2].distance, null);
  assert.equal(rankDirectory(rows, "Padel", "Any Lahore area", origin)[0].slug, "other-area");
  assert.equal(rows[0].slug, "far");
});
test("denied location uses sport and area without inventing distances", () => {
  const ranked = rankDirectory(rows, "Padel", "Valencia", null);
  assert.deepEqual(ranked.map(v => v.slug), ["other-area"]);
  assert.equal(ranked[0].distance, null);
  assert.ok(sameSport("Indoor Cricket", "cricket"));
  assert.ok(sameSport("Futsal", "football"));
  assert.match(directions(rows[0]), /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(browseUrl("/find", {date:"2026-12-19",sport:"Indoor Cricket",area:"DHA Phase 5"}), /sport=Indoor\+Cricket&area=DHA\+Phase\+5/);
});
