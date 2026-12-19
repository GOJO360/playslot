import assert from "node:assert/strict";
import test from "node:test";
import robots from "../../src/app/robots.ts";
import sitemap from "../../src/app/sitemap.ts";
import { browseUrl, rankDirectory, sameSport, directions } from "../../src/lib/availability/proximity.ts";
import { validDay, clock, price } from "../../src/lib/availability/time.ts";

test("robots.txt blocks all private dashboards and APIs while allowing public discovery", () => {
  const config = robots();
  const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
  const disallowed = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow];
  for (const priv of ["/admin", "/account", "/manager", "/bookings", "/ask", "/list-venue", "/auth/", "/api/"]) {
    assert.ok(disallowed.includes(priv), `Expected robots.txt to disallow ${priv}`);
  }
  const allowed = Array.isArray(rule.allow) ? rule.allow : [rule.allow];
  for (const pub of ["/", "/venues", "/find"]) {
    assert.ok(allowed.includes(pub), `Expected robots.txt to allow ${pub}`);
  }
});

test("sitemap.xml exposes only public discovery routes", () => {
  const entries = sitemap();
  const urls = entries.map((e) => e.url);
  assert.ok(urls.includes("https://playslot-ten.vercel.app"));
  assert.ok(urls.includes("https://playslot-ten.vercel.app/venues"));
  assert.ok(urls.includes("https://playslot-ten.vercel.app/find"));
  assert.equal(urls.some((u) => /\/(admin|account|manager|bookings|ask)/.test(u)), false);
});

test("browseUrl, sport matching, and directory ranking preserve filters deterministically", () => {
  const url = browseUrl("/venues", { date: "2026-12-20", sport: "Badminton", area: "DHA Rahbar" });
  assert.equal(url, "/venues?date=2026-12-20&sport=Badminton&area=DHA+Rahbar");
  assert.equal(sameSport("football", "Futsal"), true);
  assert.equal(sameSport("cricket", "Indoor Cricket"), true);
  const sample = [
    { slug: "warehouse", name: "Warehouse Arena", area: "DHA Rahbar", address: "Main Defence Rd", sports: ["Badminton", "Padel"], latitude: 31.3924, longitude: 74.2514 },
    { slug: "padel-rep", name: "Padel Republic", area: "DHA Phase 5", address: "DHA Phase 5", sports: ["Padel"], latitude: 31.4603, longitude: 74.4281 },
  ];
  const ranked = rankDirectory(sample, "Badminton", "DHA Rahbar", { latitude: 31.4, longitude: 74.25 });
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].slug, "warehouse");
  assert.ok(ranked[0].distance !== null && ranked[0].distance < 2);
  assert.ok(directions(sample[0]).startsWith("https://www.google.com/maps/dir/"));
});

test("Karachi date, clock, and PKR price formatting remain deterministic", () => {
  assert.equal(validDay("2026-12-20"), true);
  assert.equal(validDay("2026-02-30"), false);
  assert.equal(validDay("not-a-date"), false);
  assert.equal(clock("2026-12-20T14:00:00Z"), "19:00");
  assert.equal(price(3000), "PKR 3,000");
});
