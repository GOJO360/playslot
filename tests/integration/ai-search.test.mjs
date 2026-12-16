import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { env, execPath } from "node:process";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { URL } from "node:url";
import { createServerClient } from "@supabase/ssr";
import pg from "pg";

// Disposable local demo only. Run after seeding, with no other demo player activity.
test("Ask PlaySlot with mocked Gemini, real Auth and the seeded booking projection", async t => {
  const origin = "http://127.0.0.1:3002";
  for (const raw of [env.TEST_DATABASE_URL, env.NEXT_PUBLIC_SUPABASE_URL]) {
    const url = new URL(raw);
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && !url.search);
  }
  await assert.rejects(globalThis.fetch(origin), "Free port 3002 before running this isolated test");
  const server = spawn(execPath, ["--import", "./tests/fixtures/mock-gemini.mjs",
    "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3002"],
    { windowsHide: true, stdio: "inherit", env: { ...env, AI_API_KEY: "synthetic-test-only" } });
  t.after(async () => {
    if (server.exitCode === null && !server.signalCode) {
      const stopped = once(server, "exit");
      server.kill();
      await stopped;
    }
  });
  for (let i = 0; i < 50; i++) {
    assert.equal(server.exitCode, null, "Could not start test server");
    if (await globalThis.fetch(origin + "/").then(r => r.ok, () => false)) break;
    await delay(200);
  }

  const cookies = new Map();
  const api = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
      setAll: updates => updates.forEach(c => cookies.set(c.name, c.value)),
    },
  });
  async function ask(query, status = 200) {
    const response = await globalThis.fetch(origin + "/api/ai/search", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie:
        Array.from(cookies, ([k, v]) => k + "=" + v).join("; ") },
      body: JSON.stringify({ query }), signal: globalThis.AbortSignal.timeout(20000),
    });
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
  }
  await ask("tomorrow", 401);
  const { data, error } = await api.auth.signInWithPassword({
    email: "player@example.test", password: env.PLAYER_PASSWORD,
  });
  assert.ifError(error);
  t.after(() => api.auth.signOut({ scope: "local" }));
  const db = new pg.Client({ connectionString: env.TEST_DATABASE_URL });
  await db.connect();
  let restore;
  t.after(async () => {
    try { await restore?.(); }
    finally { await db.end(); }
  });

  const court = "b5357000-0000-4000-8000-000000000502";
  const day = (await db.query("select (now() at time zone 'Asia/Karachi')::date::text as today")).rows[0].today;
  const slots = (await db.query(`select slot_ref, blocked, booking_id, play_date::text as day
    from public.court_slots where court_id=$1 and play_date=$2::date+1 order by starts_at`, [court, day])).rows;
  assert.equal(slots.length, 6, "Seed tomorrow's synthetic court first");
  assert.ok(slots.every(s => !s.blocked && !s.booking_id), "Use a fresh synthetic fixture");
  const account = [data.user.id, day];
  const usage = "where user_id=$1 and usage_day=$2";
  const previous = (await db.query("select request_count from public.ai_usage " + usage, account)).rows[0];
  // Save and restore only the isolated test player's daily allowance.
  const reset = () => db.query("delete from public.ai_usage " + usage, account);
  restore = async () => {
    await reset();
    if (previous) await db.query("insert into public.ai_usage values ($1,$2,$3)", [...account, previous.request_count]);
  };
  await reset();

  await t.test("request size and nonempty input", async () => {
    await ask(" ", 400);
    await ask("x".repeat(1001), 400);
    await ask("x".repeat(4100), 413);
  });
  const english = "Padel in Gulberg tomorrow for 60 minutes. Ali is free 6–8 pm and Sara 7–9 pm. Max PKR 3,000 total.";
  const urdu = "Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.";
  const demo = result => result.cards.filter(card => card.venue === "Demo Padel Club (synthetic)");
  await t.test("English and Roman Urdu overlap, exact budget, review link and durations", async () => {
    for (const query of [english, urdu]) {
      const result = await ask(query);
      const cards = demo(result);
      assert.equal(cards.length, 1);
      assert.equal(result.day, slots[2].day);
      assert.equal(cards[0].total, 3000);
      assert.equal(cards[0].court, "Court A");
      assert.equal(cards[0].href, "/bookings/request?date=" + result.day + "&slot=" + slots[2].slot_ref + "&minutes=60");
    }
    assert.deepEqual(demo(await ask("30")).map(c => c.total), [1500, 1500]);
    assert.deepEqual(demo(await ask("90")).map(c => c.total), [4500, 4500]);
  });
  await t.test("blocking the second half removes the entire match", async () => {
    const block = value => db.query("update public.court_slots set blocked=$1 where slot_ref=$2", [value, slots[3].slot_ref]);
    await block(true);
    try { assert.deepEqual(demo(await ask(english)), []); }
    finally { await block(false); }
  });
  await t.test("no overlap, short window, wrong area, sport, price and clarification", async () => {
    for (const field of ["disjoint", "short"]) assert.equal((await ask(field)).kind, "window");
    for (const field of ["other area", "sport", "budget"]) assert.deepEqual(demo(await ask(field)), []);
    for (const field of ["area", "ambiguous"]) {
      const answer = await ask(field);
      assert.equal(answer.kind, "clarify");
      assert.equal(answer.message.split("?").length, 2);
    }
  });
  await t.test("malformed JSON, wrong types, invented URL and timeout fail closed", async () => {
    for (const field of ["malformed", "invalid", "injected"]) await ask(field, 502);
    await ask("timeout", 504);
  });
  await t.test("daily limit returns 429", async () => {
    await db.query("update public.ai_usage set request_count=20 " + usage, account);
    await ask(english, 429);
  });
});
