import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { URL } from "node:url";
import pg from "pg";

// Run only on the local demo database. The operator creates isolated fixtures.
// Every application operation uses the same roles and subject claims as PostgREST.
test("local booking transactions", async (t) => {
  assert.ok(env.TEST_DATABASE_URL, "Set TEST_DATABASE_URL for the local test database");
  const url = new URL(env.TEST_DATABASE_URL);
  assert.ok(["localhost","127.0.0.1","[::1]"].includes(url.hostname) && !url.search);
  const venue = randomUUID(), foreign = randomUUID(), court = randomUUID(), other = randomUUID();
  const connections = [];
  async function connect(user) {
    const db = new pg.Client({ connectionString: url.href, statement_timeout: 10000 });
    await db.connect();
    connections.push(db);
    if (user) {
      await db.query("set role authenticated");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    }
    return db;
  }
  const op = await connect();
  t.after(async () => {
    for (const db of connections.slice(1)) await db.end();
    try {
      await op.query("begin");
      await op.query("update public.court_slots set booking_id=null where court_id in ($1,$2)", [court,other]);
      await op.query("delete from public.bookings where court_id in ($1,$2)", [court,other]);
      await op.query("delete from public.court_slots where court_id in ($1,$2)", [court,other]);
      await op.query("delete from public.courts where id in ($1,$2)", [court,other]);
      await op.query("delete from public.venues where id in ($1,$2)", [venue,foreign]);
      await op.query("commit");
    } finally { await op.end(); }
  });

  async function user(name) {
    const result = await op.query("select id from auth.users where email=$1", [name + "@example.test"]);
    assert.equal(result.rowCount, 1, "Register " + name + " before running tests");
    return result.rows[0].id;
  }
  const playerId = await user("player"), managerId = await user("manager");
  const p = await connect(playerId), retry = await connect(playerId);
  const m = await connect(managerId), m2 = await connect(managerId);
  const anon = await connect();
  await anon.query("set role anon");
  await op.query("insert into public.venues values ($1,'Race A','Test'),($2,'Race B','Test')", [venue,foreign]);
  await op.query("insert into public.venue_memberships values ($1,$2)", [managerId,venue]);
  await op.query("insert into public.courts values ($1,$2,'A','Padel',1000),($3,$4,'B','Padel',1000)",
    [court,venue,other,foreign]);
  const day = "2092-10-10";
  await m.query("select public.publish_slots($1,$2,0,1440)", [court,day]);
  await m.query("select public.publish_slots($1,'2092-10-11',0,30)", [court]);
  await op.query("select public.publish_slots($1,$2,0,1440)", [other,day]);
  const slots = (await m.query("select * from public.court_slots where court_id=$1 order by starts_at", [court])).rows;
  const slot = i => slots[i].slot_ref;
  const call = async (db, sql, args) => (await db.query(sql,args)).rows[0]?.value;
  const submit = (db, i, minutes, key = randomUUID(), price = minutes / 30 * 1000) =>
    call(db, "select public.request_booking($1,$2,$3,$4) as value", [slot(i),minutes,price,key]);
  const review = (db, id, action="approve", at=venue) =>
    db.query("select public.review_booking($1,$2,$3)", [id,at,action]);
  const cancel = (db, id) => db.query("select public.cancel_booking($1)", [id]);
  const state = (db, id, at=null) =>
    call(db,"select status as value from public.booking_history($1) where id=$2",[at,id]);
  const count = id => call(op, "select count(*)::int as value from public.court_slots where booking_id=$1",[id]);
  const block = (db, i, flag=true) =>
    db.query("update public.court_slots set blocked=$1 where slot_ref=$2", [flag, slot(i)]);
  const options = i => call(anon, "select max_minutes as value from public.booking_options($1) where slot_ref=$2", [day,slot(i)]);

  await t.test("venue summary uses Karachi today and the live request queue across dates", async () => {
    const summary = async () => (await m.query(`select pending::int, open_blocks::int, reserved::int,
      blocked::int from public.venue_dashboard() where venue_id=$1
      and play_date=(now() at time zone 'Asia/Karachi')::date`, [venue])).rows[0];
    const empty = { pending: 0, open_blocks: 0, reserved: 0, blocked: 0 };
    assert.deepEqual(await summary(), empty);
    await m.query(`select public.publish_slots($1,(now() at time zone 'Asia/Karachi')::date,0,90)`, [court]);
    await m.query(`update public.court_slots set blocked=true where court_id=$1
      and starts_at=date_trunc('day',now() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'`, [court]);
    const base = { ...empty, open_blocks: 2, blocked: 1 };
    assert.deepEqual(await summary(), base);
    const request = await submit(p, 36, 60);
    assert.deepEqual(await summary(), { ...base, pending: 1 });
    await review(m, request);
    assert.deepEqual(await summary(), base);
    await cancel(p, request);
    assert.equal(await state(p, request), "cancelled");
    assert.deepEqual(await summary(), base);
  });

  // Hold the first transaction open until PostgreSQL reports the competing
  // connection waiting on it. This proves overlap without timing assumptions.
  async function race(first, second, winner, contender) {
    await first.query("begin");
    let result, waiting = false;
    try {
      result = await winner();
      const pending = contender().then(value => ({value}), error => ({error}));
      for (let n = 0; n < 100; n++) {
        waiting = await call(op, "select $1::int=any(pg_blocking_pids($2)) as value",
          [first.processID, second.processID]);
        if (waiting) break;
        await delay(10);
      }
      await first.query("commit");
      const outcome = await pending;
      assert.ok(waiting, "Expected concurrent database lock contention");
      return {result, ...outcome};
    } catch (e) { await first.query("rollback"); throw e; }
  }

  await t.test("contiguous durations, gaps, cross-midnight, quote checks", async () => {
    assert.equal(await options(47), 60);
    await block(m,2);
    assert.equal(await options(0),60);
    assert.equal(await options(1),30);
    assert.equal(await options(2),undefined);
    await assert.rejects(submit(p,0,90), /conflict/);
    await assert.rejects(submit(p,0,45), /invalid/);
    await assert.rejects(submit(p,0,60,randomUUID(),1000), /price_changed/);
    await block(m,2,false);
  });

  await t.test("simultaneous retries and stable original after confirmation", async () => {
    const key = randomUUID();
    const {result,value} = await race(p,retry,()=>submit(p,0,90,key),()=>submit(retry,0,90,key));
    assert.equal(value,result);
    assert.equal(await state(m,result,venue),"pending");
    assert.equal(await count(result),0);
    assert.equal(await options(0),90);
    await review(m,result);
    assert.equal(await count(result),3);
    assert.equal(await options(0),undefined);
    assert.equal(await submit(p,0,90,key),result);
    await assert.rejects(submit(p,0,60,key),/key_reused/);
    await assert.rejects(review(m,result),/already_decided/);
    await assert.rejects(submit(p,1,30),/conflict/);
  });

  await t.test("only one overlapping approval commits and the loser gets no blocks",async()=>{
    const a=await submit(p,4,60), b=await submit(m,5,90);
    const {error}=await race(m,m2,()=>review(m,a),()=>review(m2,b));
    assert.match(error.message,/conflict/);
    assert.equal(await state(p,a),"confirmed");
    assert.equal(await state(m,b),"pending");
    assert.equal(await count(a),2);
    assert.equal(await count(b),0);
    await review(m,b,"decline");
    assert.equal(await state(m,b),"declined");
    await assert.rejects(cancel(m,b),/already_decided/);
  });

  await t.test("manual block wins against approval",async()=>{
    const id=await submit(p,10,90);
    const {error}=await race(m,m2,()=>block(m,11),()=>review(m2,id));
    assert.match(error.message,/conflict/);
    assert.equal(await count(id),0);
    assert.equal(await state(p,id),"pending");
    await cancel(p,id);
    assert.equal(await state(p,id),"cancelled");
    assert.equal(await options(11),undefined);
  });

  await t.test("approval wins against manual block, cancellation releases only owned rows",async()=>{
    const id=await submit(p,14,60), adjacent=await submit(m,16,30);
    await review(m,adjacent);
    const {error}=await race(m,m2,()=>review(m,id),()=>block(m2,15));
    assert.equal(error.code,"23514");
    await m.query("select public.publish_slots($1,$2,420,480)",[court,day]);
    await block(m,14,false);
    assert.equal(await count(id),2);
    assert.equal(await options(14),undefined);
    await assert.rejects(cancel(m,id),/forbidden/);
    await cancel(p,id);
    assert.equal(await count(id),0);
    assert.equal(await count(adjacent),1);
    assert.equal(await options(14),60);
    assert.equal(await options(11),undefined);
  });

  await t.test("price changes preserve the pending quote",async()=>{
    const id=await submit(p,20,60);
    await m.query("update public.courts set price_pkr=1500 where id=$1",[court]);
    await assert.rejects(review(m,id),/price_changed/);
    assert.equal(await count(id),0);
    assert.equal(await call(p,"select quote_pkr::int as value from public.booking_history() where id=$1",[id]),2000);
    await m.query("update public.courts set price_pkr=1000 where id=$1",[court]);
  });

  await t.test("simultaneous same-player multi-tab submissions deduplicate while preserving other players and rebooking", async () => {
    const { result, value } = await race(
      p,
      retry,
      () => submit(p, 22, 60, randomUUID()),
      () => submit(retry, 22, 60, randomUUID()),
    );
    assert.equal(value, result);
    const pendingRows = await call(
      op,
      "select count(*)::int as value from public.bookings where player_id=$1 and court_id=$2 and starts_at=$3 and minutes=60 and status='pending'",
      [playerId, court, slots[22].starts_at],
    );
    assert.equal(pendingRows, 1);

    // Different player can still request the exact same open slot until approved.
    const otherPlayerReq = await submit(m, 22, 60, randomUUID());
    assert.notEqual(otherPlayerReq, result);
    assert.equal(await state(m, otherPlayerReq), "pending");

    // Cancelling allows the original player to legitimately rebook the same slot.
    await cancel(p, result);
    assert.equal(await state(p, result), "cancelled");
    const rebooked = await submit(p, 22, 60, randomUUID());
    assert.notEqual(rebooked, result);
    assert.equal(await state(p, rebooked), "pending");
    await cancel(p, rebooked);
    await cancel(m, otherPlayerReq);
  });

  await t.test("past starts expire in both feeds and cannot be approved or cancelled",async()=>{
    await op.query("select public.publish_slots($1,'2020-01-01',0,60)",[court]);
    const id=await call(op,`insert into public.bookings(player_id,submission_key,court_id,starts_at,minutes,quote_pkr)
      values ($1,gen_random_uuid(),$2,'2019-12-31 19:00Z',60,2000) returning id as value`,[playerId,court]);
    assert.equal(await state(p,id),"expired");
    assert.equal(await state(m,id,venue),"expired");
    await assert.rejects(review(m,id),/expired/);
    await assert.rejects(cancel(p,id),/expired/);
    assert.equal(await count(id),0);
    await op.query("update public.bookings set status='confirmed' where id=$1",[id]);
    assert.equal(await state(p,id),"completed");
    await assert.rejects(cancel(p,id),/expired/);
  });

  await t.test("cross-account, wrong venue, revoked membership, direct writes and anonymous access",async()=>{
    const id=await submit(p,25,30);
    assert.equal(await state(m,id),undefined);
    assert.equal(await state(p,id,venue),undefined);
    await assert.rejects(cancel(m,id),/forbidden/);
    await assert.rejects(review(p,id),/forbidden/);
    await assert.rejects(review(m,id,"decline",foreign),/forbidden/);
    const foreignId=await call(p,`select public.request_booking(slot_ref,30,1000,$2) as value
      from public.booking_options($1) where venue_name='Race B' limit 1`,[day,randomUUID()]);
    assert.ok(foreignId);
    assert.equal(await state(m,foreignId,foreign),undefined);
    await assert.rejects(review(m,foreignId,"approve",foreign),/forbidden/);
    await assert.rejects(review(m,foreignId,"approve",venue),/forbidden/);
    await assert.rejects(submit(anon,25,30),{code:"42501"});
    await assert.rejects(state(anon,id),{code:"42501"});
    for(const db of [m,p]){
      for(const sql of ["select * from public.bookings","insert into public.bookings default values",
        "update public.bookings set status='confirmed'","delete from public.bookings",
        "update public.court_slots set booking_id=null",
        "select public.lock_booking_slots(null,now(),30)"]){
        await assert.rejects(db.query(sql),{code:"42501"});
      }
    }
    await op.query("delete from public.venue_memberships where venue_id=$1",[venue]);
    await assert.rejects(review(m,id),/forbidden/);
    assert.equal(await state(m,id,venue),undefined);
    assert.equal(await state(p,id),"pending");
  });
});
