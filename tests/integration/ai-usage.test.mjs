import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import test from "node:test";
import { URL } from "node:url";
import pg from "pg";

test("atomic Karachi quota and database privileges", async t => {
  const url = new URL(env.TEST_DATABASE_URL);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && !url.search);
  const pool = new pg.Pool({ connectionString: url.href, max: 6, statement_timeout: 8000 });
  const player = randomUUID(), other = randomUUID();
  await pool.query("insert into auth.users(id) values ($1), ($2)", [player, other]);
  t.after(async () => {
    try { await pool.query("delete from auth.users where id in ($1,$2)", [player, other]); }
    finally { await pool.end(); }
  });
  async function run(id, sql = "select public.consume_ai_search() as ok") {
    const db = await pool.connect();
    try {
      await db.query("begin");
      await db.query(id ? "set local role authenticated" : "set local role anon");
      if (id) await db.query("select set_config('request.jwt.claim.sub', $1, true)", [id]);
      const result = await db.query(sql);
      await db.query("commit");
      return result.rows[0]?.ok;
    } catch (error) {
      await db.query("rollback");
      throw error;
    } finally { db.release(); }
  }
  await assert.rejects(run(null), { code: "42501" });
  await assert.rejects(run(player, "select * from public.ai_usage"), { code: "42501" });
  await assert.rejects(run(player, "update public.ai_usage set request_count=1"), { code: "42501" });
  const results = await Promise.all(Array.from({ length: 30 }, () => run(player)));
  assert.equal(results.filter(Boolean).length, 20);
  assert.equal(await run(player), false);
  assert.equal(await run(other), true);
  const counts = await pool.query(`select request_count from public.ai_usage where user_id in ($1,$2)
    and usage_day=(now() at time zone 'Asia/Karachi')::date order by request_count`, [player, other]);
  assert.deepEqual(counts.rows.map(r => r.request_count), [1, 20]);
});
