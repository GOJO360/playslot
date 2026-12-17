import assert from "node:assert/strict";
import { env } from "node:process";
import test from "node:test";
import { URL } from "node:url";
import { createClient } from "@supabase/supabase-js";

const assigned = "b53d722c-5400-4153-bfe8-c4121a5ec501";
const unassigned = "b53d722c-5400-4153-bfe8-c4121a5ec502";

function client() {
  const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL);
  assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(url.hostname),
    "Run these tests only against a local Supabase instance.");
  return createClient(url.href, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

async function login(t, name, password) {
  assert.ok(password, "Set the local test password for " + name);
  const api = client();
  const { data, error } = await api.auth.signInWithPassword({
    email: name + "@example.test", password,
  });
  assert.ifError(error);
  t.after(async () => {
    const { error } = await api.auth.signOut({ scope: "local" });
    assert.ifError(error);
  });
  return { api, id: data.user.id };
}

async function rows(query, expected) {
  const { data, error } = await query;
  assert.ifError(error);
  assert.deepEqual(data, expected);
}

test("signed-out visitors cannot read application data", async () => {
  const api = client();
  for (const table of ["profiles", "venue_memberships", "venues"]) {
    const { data, error } = await api.from(table).select("*");
    assert.equal(error?.code, "42501", table);
    assert.equal(data, null);
  }
});

test("player and manager permissions through the public API", async (t) => {
  const player = await login(t, "player", env.PLAYER_PASSWORD);
  const manager = await login(t, "manager", env.MANAGER_PASSWORD);
  assert.notEqual(player.id, manager.id);
  // The optional local marketplace seed assigns exactly five additional demo clubs.
  const listings = await client().rpc("venue_catalogue", { p_date: "2099-01-01" });
  assert.ifError(listings.error);
  const expected = [assigned];
  if (listings.data.some(c => c.venue_name === "Demo Five Arena")) {
    for (const n of [501, 601, 701, 801, 901]) expected.push("b5357000-0000-4000-8000-000000000" + n);
  }
  expected.sort();

  await t.test("both users see only their own profile", async () => {
    for (const [self, other] of [[player, manager], [manager, player]]) {
      await rows(self.api.from("profiles").select("id"), [{ id: self.id }]);
      await rows(self.api.from("profiles").select("id").eq("id", other.id), []);
    }
  });

  await t.test("only the owner can update the two profile fields", async () => {
    const fields = "display_name,ask_language";
    const current = await player.api.from("profiles").select(fields).single();
    assert.ifError(current.error);
    const changes = { display_name: "Demo Player", ask_language: "ur-Latn" };
    const update = values => player.api.from("profiles").update(values).eq("id", player.id);
    try {
      await rows(update(changes).select(fields), [changes]);
      await rows(player.api.from("profiles").select(fields), [changes]);
      await rows(manager.api.from("profiles").update({ display_name: "Different" })
        .eq("id", player.id).select(fields), []);
      await rows(player.api.from("profiles").select(fields), [changes]);
      for (const invalid of [{ ask_language: "fr" }, { display_name: " " }, { display_name: "x".repeat(51) }]) {
        assert.equal((await update(invalid)).error?.code, "23514");
      }
      for (const protectedField of [{ id: player.id }, { created_at: new Date().toISOString() }]) {
        assert.equal((await update(protectedField)).error?.code, "42501");
      }
      assert.equal((await client().from("profiles").update(changes).eq("id", player.id)).error?.code, "42501");
    } finally {
      assert.ifError((await update(current.data)).error);
    }
  });

  await t.test("dashboard summaries are restricted to assigned venues", async () => {
    await rows(player.api.rpc("venue_dashboard"), []);
    const { data, error } = await manager.api.rpc("venue_dashboard");
    assert.ifError(error);
    assert.deepEqual(data.map(row => row.venue_id).sort(), expected);
    assert.equal((await client().rpc("venue_dashboard")).error?.code, "42501");
  });

  await t.test("players see no memberships or venues", async () => {
    await rows(player.api.from("venue_memberships").select("*"), []);
    await rows(player.api.from("venues").select("id"), []);
  });

  await t.test("manager sees the assignment and cannot read the second venue by ID", async () => {
    await rows(manager.api.from("venue_memberships").select("*").order("venue_id"),
      expected.map(venue_id => ({ user_id: manager.id, venue_id })));
    await rows(manager.api.from("venues").select("id").order("id"), expected.map(id => ({ id })));
    await rows(manager.api.from("venues").select("*").eq("id", unassigned), []);
  });

  await t.test("neither account can self-assign a venue", async () => {
    for (const { api, id } of [player, manager]) {
      const { error } = await api.from("venue_memberships")
        .insert({ user_id: id, venue_id: unassigned });
      assert.equal(error?.code, "42501");
    }
  });
});
