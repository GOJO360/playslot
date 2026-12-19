begin;

-- Upgrade request_booking() to ATOMIC INSTANT BOOKING:
--   • Auto-confirms valid bookings immediately (status = 'confirmed').
--   • Locks and reserves ALL consecutive 30-min court_slots atomically.
--   • Blocks double bookings, blocked slots, overlapping reservations & stale prices.
--   • Preserves exact idempotency on repeated submission_key retries.
--   • Never auto-confirms or alters historical 'pending' booking rows.
--   • Keeps review_booking() intact so managers can resolve historical pending requests.

create or replace function public.request_booking(
  p_slot uuid,
  p_minutes integer,
  p_quote bigint,
  p_key uuid
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous public.bookings%rowtype;
  existing_active uuid;
  target public.court_slots%rowtype;
  new_end timestamptz;
  total bigint;
  result uuid;
  available boolean;
  allocated integer;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if p_key is null or p_slot is null or p_minutes is null or p_minutes not in (30, 60, 90)
     or p_quote is null or p_quote <= 0 then
    raise exception 'invalid';
  end if;

  -- 1. Serialize same-key retries first (preserves exact idempotency contract).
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

  -- 2. Serialize same-player overlapping checks on the same court.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':' || target.court_id::text, 0));
  select id into existing_active
    from public.bookings
    where player_id = actor
      and court_id = target.court_id
      and status in ('pending', 'confirmed')
      and starts_at < new_end
      and (starts_at + make_interval(mins => minutes)) > target.starts_at
    limit 1;
  if existing_active is not null then
    return existing_active;
  end if;

  -- 3. Revalidate server-side price under share lock & lock all consecutive court_slots FOR UPDATE.
  select price_pkr::bigint * (p_minutes / 30) into total
    from public.courts where id = target.court_id for share;
  available := public.lock_booking_slots(target.court_id, target.starts_at, p_minutes);
  if target.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if not available then raise exception 'conflict'; end if;
  if total is distinct from p_quote then raise exception 'price_changed'; end if;

  -- 4. Insert immediately as CONFIRMED and allocate every required 30-min block atomically.
  insert into public.bookings(player_id, submission_key, court_id, starts_at, minutes, quote_pkr, status)
    values (actor, p_key, target.court_id, target.starts_at, p_minutes, total, 'confirmed')
    returning id into result;

  update public.court_slots
    set booking_id = result
    where court_id = target.court_id
      and starts_at >= target.starts_at
      and starts_at < new_end
      and not blocked
      and booking_id is null;
  get diagnostics allocated = row_count;

  if allocated <> p_minutes / 30 then
    raise exception 'conflict';
  end if;

  return result;
exception
  when unique_violation then
    select id into existing_active
      from public.bookings
      where player_id = actor
        and court_id = target.court_id
        and status in ('pending', 'confirmed')
        and starts_at < new_end
        and (starts_at + make_interval(mins => minutes)) > target.starts_at
      limit 1;
    if existing_active is not null then return existing_active; end if;
    raise;
end;
$$;

revoke all on function public.request_booking(uuid, integer, bigint, uuid) from public, anon, authenticated;
grant execute on function public.request_booking(uuid, integer, bigint, uuid) to authenticated;

commit;
