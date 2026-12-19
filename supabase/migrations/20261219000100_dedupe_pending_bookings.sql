begin;

-- 1. Safely reconcile any pre-existing duplicate active pending bookings
--    for the exact same (player_id, court_id, starts_at, minutes), keeping
--    the most recent pending request active and marking older duplicates cancelled.
with ranked as (
  select id,
         row_number() over (
           partition by player_id, court_id, starts_at, minutes
           order by created_at desc, id desc
         ) as rn
  from public.bookings
  where status = 'pending'
)
update public.bookings b
set status = 'cancelled', updated_at = now()
from ranked r
where b.id = r.id and r.rn > 1;

-- 2. Enforce at most one active pending request per player for the same
--    (court_id, starts_at, minutes). Uses stable database identifiers only.
--    Different players may still request the same open slot until approved,
--    and cancelled/declined/confirmed rows never block rebooking.
create unique index if not exists bookings_one_active_pending_per_player
  on public.bookings (player_id, court_id, starts_at, minutes)
  where status = 'pending';

-- 3. Harden request_booking to serialize simultaneous multi-tab submissions
--    from the same player for the same court/start/duration even when different
--    submission keys are generated, returning the existing pending request ID
--    cleanly instead of raising a unique_violation error.
create or replace function public.request_booking(
  p_slot uuid, p_minutes integer, p_quote bigint, p_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous public.bookings%rowtype;
  existing_pending uuid;
  target public.court_slots%rowtype;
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

  -- Serialize simultaneous multi-tab requests from the same player for the
  -- exact same court, start time, and duration (even with distinct p_key values).
  perform pg_advisory_xact_lock(
    hashtextextended(actor::text || ':' || target.court_id::text || ':' || target.starts_at::text || ':' || p_minutes::text, 0)
  );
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
