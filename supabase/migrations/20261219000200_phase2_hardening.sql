begin;

-- 1. Safely revoke legacy unhardened venue review RPCs if present.
--    All reviews must flow through public.owner_queue_page and public.decide_owner_v2.
do $$
begin
  if to_regprocedure('public.owner_queue()') is not null then
    execute 'revoke all on function public.owner_queue() from public, anon, authenticated';
  end if;
  if to_regprocedure('public.decide_owner(uuid,text,boolean)') is not null then
    execute 'revoke all on function public.decide_owner(uuid, text, boolean) from public, anon, authenticated';
  end if;
end $$;

-- 2. Protect the final Super Admin account at the database level.
create or replace function public.protect_last_platform_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('playslot.allow_last_admin_delete', true) = 'true' then
    return old;
  end if;
  if (select count(*) from public.platform_admins where user_id <> old.user_id) = 0 then
    raise exception 'cannot_remove_last_platform_admin';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_last_platform_admin on public.platform_admins;
create trigger trg_protect_last_platform_admin
  before delete on public.platform_admins
  for each row execute function public.protect_last_platform_admin();

-- 3. Distinguish demo vs real partner venues and store onboarding address & sport.
alter table public.venues
  add column if not exists is_demo boolean not null default false,
  add column if not exists address text,
  add column if not exists sport text;

update public.venues
set is_demo = true
where lower(name) like 'demo %' or lower(name) like '%(demo)%' or lower(name) like '%synthetic%';

-- 4. Refund AI search quota when an upstream AI provider fails/times out.
create or replace function public.refund_ai_search()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  today_pkt date := (statement_timestamp() at time zone 'Asia/Karachi')::date;
  remaining integer;
begin
  if caller is null then return; end if;
  update public.ai_usage
    set request_count = request_count - 1
    where user_id = caller and usage_day = today_pkt and request_count > 1
    returning request_count into remaining;
  if not found then
    delete from public.ai_usage
      where user_id = caller and usage_day = today_pkt and request_count = 1;
  end if;
end;
$$;

revoke all on function public.refund_ai_search() from public, anon, authenticated;
grant execute on function public.refund_ai_search() to authenticated;

-- 5. Real KPI overview stats for Super Admin dashboard (no fabricated metrics).
create or replace function public.admin_overview_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today_pkt date := (statement_timestamp() at time zone 'Asia/Karachi')::date;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'venues', (select count(*) from public.venues),
    'demo_venues', (select count(*) from public.venues where is_demo = true),
    'partner_venues', (select count(*) from public.venues where is_demo = false),
    'courts', (select count(*) from public.courts),
    'bookings', (select count(*) from public.bookings),
    'pending_bookings', (select count(*) from public.bookings where status = 'pending'),
    'confirmed_bookings', (select count(*) from public.bookings where status = 'confirmed'),
    'ai_searches_today', coalesce((select sum(request_count) from public.ai_usage where usage_day = today_pkt), 0)
  );
end;
$$;

revoke all on function public.admin_overview_stats() from public, anon, authenticated;
grant execute on function public.admin_overview_stats() to authenticated;

-- 6. Harden request_booking to prevent overlapping active pending requests
--    from the SAME player on the SAME court (e.g. 18:00/30m + 18:00/60m or 18:30/60m).
create or replace function public.request_booking(
  p_slot uuid, p_minutes integer, p_quote bigint, p_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous public.bookings%rowtype;
  existing_pending uuid;
  overlapping_pending uuid;
  target public.court_slots%rowtype;
  new_end timestamptz;
  total bigint;
  result uuid;
  available boolean;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if p_key is null or p_slot is null or p_minutes is null or p_minutes not in (30,60,90)
     or p_quote is null or p_quote <= 0 then raise exception 'invalid'; end if;

  -- Serialize same-key retries first (preserves exact idempotency contract).
  perform pg_advisory_xact_lock(hashtextextended(actor::text || p_key::text, 0));
  select * into previous from public.bookings where player_id = actor and submission_key = p_key;
  select * into target from public.court_slots where slot_ref = p_slot;
  if previous.id is not null then
    if previous.court_id is distinct from target.court_id
       or previous.starts_at is distinct from target.starts_at
       or previous.minutes <> p_minutes or previous.quote_pkr <> p_quote then
      raise exception 'key_reused';
    end if;
    return previous.id;
  end if;

  if target.court_id is null then raise exception 'conflict'; end if;
  new_end := target.starts_at + make_interval(mins => p_minutes);

  -- Serialize all pending checks per (player_id, court_id) so overlapping multi-tab
  -- requests cannot slip through simultaneously.
  perform pg_advisory_xact_lock(
    hashtextextended(actor::text || ':' || target.court_id::text, 0)
  );

  -- Exact duplicate active pending request returns existing ID cleanly.
  select id into existing_pending
    from public.bookings
    where player_id = actor
      and court_id = target.court_id
      and starts_at = target.starts_at
      and minutes = p_minutes
      and status = 'pending'
    limit 1;
  if existing_pending is not null then
    return existing_pending;
  end if;

  -- Overlapping active pending request from the same player returns existing ID cleanly
  -- instead of letting one player hoard overlapping durations on the same court.
  select id into overlapping_pending
    from public.bookings
    where player_id = actor
      and court_id = target.court_id
      and status = 'pending'
      and starts_at < new_end
      and (starts_at + make_interval(mins => minutes)) > target.starts_at
    limit 1;
  if overlapping_pending is not null then
    return overlapping_pending;
  end if;

  select price_pkr::bigint * (p_minutes / 30) into total
    from public.courts where id = target.court_id for share;
  available := public.lock_booking_slots(target.court_id, target.starts_at, p_minutes);
  if target.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if not available then raise exception 'conflict'; end if;
  if total is distinct from p_quote then raise exception 'price_changed'; end if;

  insert into public.bookings(player_id, submission_key, court_id, starts_at, minutes, quote_pkr)
    values (actor, p_key, target.court_id, target.starts_at, p_minutes, total)
    returning id into result;
  return result;
exception
  when unique_violation then
    select id into existing_pending
      from public.bookings
      where player_id = actor
        and court_id = target.court_id
        and starts_at = target.starts_at
        and minutes = p_minutes
        and status = 'pending'
      limit 1;
    if existing_pending is not null then
      return existing_pending;
    end if;
    raise;
end;
$$;

commit;
