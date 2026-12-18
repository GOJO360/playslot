import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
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
  const inserted = [];
  const client = jar => createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: updates => updates.forEach(c => jar.set(c.name, c.value)),
    },
  });
  const api = client(cookies);
  async function ask(query, status = 200, jar = cookies) {
    const response = await globalThis.fetch(origin + "/api/ai/search", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie:
        Array.from(jar, ([k, v]) => k + "=" + v).join("; ") },
      body: JSON.stringify(typeof query === "string" ? { query } : query), signal: globalThis.AbortSignal.timeout(20000),
    });
    const result = await response.json();
    if (result.saved) inserted.push(result.saved.id);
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
    await db.query("delete from public.search_history where id=any($1::uuid[]) and user_id=$2", [inserted, data.user.id]);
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
    const start = Date.now();
    await ask("timeout", 504);
    assert.ok(Date.now() - start < 18000, "Providers must share one deadline");
  });
  // Independent allowance for the Part 6A cases in this disposable local database.
  await reset();
  const otherCookies = new Map();
  const manager = client(otherCookies);
  const signedIn = await manager.auth.signInWithPassword({
    email: "manager@example.test", password: env.MANAGER_PASSWORD,
  });
  assert.ifError(signedIn.error);
  t.after(() => manager.auth.signOut({ scope: "local" }));
  const managerId = signedIn.data.user.id;
  const count = async () => (await db.query("select request_count from public.ai_usage " + usage, account)).rows[0]?.request_count;

  await t.test("specific start uses one open block and an exact quote", async () => {
    const result = await ask("Any padel in Gulberg at 7 PM tomorrow?");
    assert.equal(result.cards.length, 1);
    assert.equal(result.cards[0].minutes, 30);
    assert.equal(result.cards[0].total, 1500);
    assert.equal(result.saved.start_minute, 1140);
    assert.equal(result.saved.end_minute, 1170);
    assert.equal(result.saved.max_total_pkr, null);
  });

  await t.test("503 and timeout use one backup, one charge, and preserve model on deterministic steps", async () => {
    const before = await count();
    const answer = await ask("failover 503");
    assert.equal(answer.saved.model, "gpt-5.4-nano");
    assert.equal(demo(answer)[0].total, 3000);
    assert.equal(await count(), before + 1);
    const rerun = await ask({ searchId: answer.saved.id });
    assert.equal(rerun.saved.model, "gpt-5.4-nano");
    assert.equal(await count(), before + 1);
    const prompt = await ask("failover duration");
    assert.equal(prompt.field, "duration");
    const continued = await ask({ query: "aik ghanta", continuation: prompt.continuation });
    assert.equal(continued.saved.model, "gpt-5.4-nano");
    assert.equal(await count(), before + 2);
    const slow = await ask("slow primary");
    assert.equal(slow.saved.model, "gpt-5.4-nano");
    assert.equal(await count(), before + 3);
    await ask("both unavailable", 502);
    await ask("primary 400", 502);
    await ask("failover malformed", 502);
    assert.equal(await count(), before + 6);
  });
  await reset();

  await t.test("English and Roman Urdu continue the same signed search, one field at a time", async () => {
    for (const [message, answer] of [[english, "60 minutes"], [urdu, "aik ghanta"]]) {
      const prompt = await ask(message.replace(/60 minutes?|60 minute/g, ""));
      assert.equal(prompt.field, "duration");
      assert.equal(prompt.message, "How long do you want to play?");
      const { continuation } = prompt;
      const before = await count();
      await ask({ query: answer, continuation: "x" + continuation }, 400);
      await ask({ query: answer, continuation }, 400, otherCookies);
      const result = await ask({ query: answer, continuation });
      assert.equal(await count(), before);
      assert.equal(demo(result)[0].total, 3000);
      assert.equal(result.saved.duration_minutes, 60);
      assert.equal(result.saved.start_minute, 1140);
      assert.equal(result.saved.end_minute, 1200);
      assert.equal(result.saved.play_date, slots[2].day);
    }
    const first = await ask("missing both");
    assert.equal(first.field, "area");
    // The area fixture also returns other changed fields. They must be ignored.
    const charges = await count();
    const second = await ask({ query: "Gulberg", continuation: first.continuation });
    assert.equal(await count(), charges);
    assert.equal(second.field, "duration");
    const last = await ask({ query: "aik ghanta", continuation: second.continuation });
    assert.equal(demo(last)[0].total, 3000);
    assert.equal(last.saved.max_total_pkr, 3000);
    assert.equal(last.saved.sport, "padel");
    const short = await ask({ query: "aadha ghanta", continuation: second.continuation });
    assert.equal(short.saved.duration_minutes, 30);
    assert.equal(await count(), charges);
  });

  await t.test("private typed history, no names or raw text, no cross-account reads or reruns", async () => {
    const { saved } = await ask(english);
    const own = await api.from("search_history").select("*").eq("id", saved.id).single();
    assert.ifError(own.error);
    assert.equal(own.data.user_id, data.user.id);
    assert.equal(own.data.outcome, "matches");
    assert.equal(own.data.result_count, 1);
    assert.equal(own.data.prompt_version, 4);
    assert.equal(own.data.model, "gemini-3.5-flash-lite");
    assert.doesNotMatch(JSON.stringify(own.data), /Ali|Sara|tomorrow|windows|query|slot_ref/);
    const foreign = await manager.from("search_history").select("*").eq("id", saved.id);
    assert.ifError(foreign.error);
    assert.deepEqual(foreign.data, []);
    assert.ok((await manager.from("search_history").insert(own.data)).error);
    assert.ok((await manager.from("search_history").update({ area: "Changed" }).eq("id", saved.id)).error);
    await ask({ searchId: saved.id }, 404, otherCookies);
    await ask({ searchId: saved.id, area: "DHA" }, 400);
  });

  await t.test("only an explicit published area can change after no matches", async () => {
    const empty = await ask("other area");
    assert.equal(empty.cards.length, 0);
    assert.equal(empty.saved.outcome, "no_match");
    assert.ok(empty.areas.includes("DHA"));
    const searchId = empty.saved.id;
    const before = await count();
    await ask({ searchId, area: "DHA", duration_minutes: 30 }, 400);
    await ask({ searchId, area: "Unpublished area" }, 409);
    const alternative = await ask({ searchId, area: "DHA" });
    assert.equal(alternative.saved.previous_area, empty.saved.area);
    assert.equal(alternative.saved.area, "DHA");
    assert.ok(alternative.cards.some(card => card.court === "Court B" && card.total === 3000));
    for (const field of ["sport", "play_date", "start_minute", "end_minute", "duration_minutes", "max_total_pkr"]) {
      assert.equal(alternative.saved[field], empty.saved[field]);
    }
    assert.equal(await count(), before);
    const budget = await ask("budget");
    assert.ok(!budget.areas.includes("DHA"));
  });

  await t.test("reruns recheck prices, blocks, pending and approved bookings with no provider call", async () => {
    const original = await ask(english);
    const before = await count();
    const rerun = () => ask({ searchId: original.saved.id });
    const venue = "b5357000-0000-4000-8000-000000000501";
    const assignment = await db.query("insert into public.venue_memberships values ($1,$2) on conflict do nothing",
      [managerId, venue]);
    const setPrice = value => db.query("update public.courts set price_pkr=$1 where id=$2", [value, court]);
    const block = value => db.query("update public.court_slots set blocked=$1 where slot_ref=$2", [value, slots[3].slot_ref]);
    let booking;
    try {
      await setPrice(1300);
      assert.equal(demo(await rerun())[0].total, 2600);
      await setPrice(1600);
      assert.deepEqual(demo(await rerun()), []);
      await setPrice(1500);
      await block(true);
      const blocked = await rerun();
      assert.deepEqual(demo(blocked), []);
      assert.ok(blocked.areas.includes("DHA"));
      await block(false);
      await ask({ searchId: blocked.saved.id, area: "DHA" }, 409);
      const request = await api.rpc("request_booking", {
        p_slot: slots[2].slot_ref, p_minutes: 60, p_quote: 3000, p_key: randomUUID(),
      });
      assert.ifError(request.error);
      booking = request.data;
      assert.equal(demo(await rerun()).length, 1);
      const approval = await manager.rpc("review_booking", { p_booking: booking, p_venue: venue, p_action: "approve" });
      assert.ifError(approval.error);
      assert.deepEqual(demo(await rerun()), []);
      assert.equal(await count(), before);
    } finally {
      await setPrice(1500);
      await block(false);
      if (booking) {
        const cancelled = await api.rpc("cancel_booking", { p_booking: booking });
        assert.ifError(cancelled.error);
        await db.query("delete from public.bookings where id=$1", [booking]);
      }
      if (assignment.rowCount) await db.query("delete from public.venue_memberships where user_id=$1 and venue_id=$2",
        [managerId, venue]);
    }
    assert.equal(demo(await rerun()).length, 1);
  });

  await t.test("daily limit returns 429", async () => {
    await db.query("update public.ai_usage set request_count=20 " + usage, account);
    await ask(english, 429);
  });
});
