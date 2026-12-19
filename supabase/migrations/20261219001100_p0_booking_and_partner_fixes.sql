begin;

-- P0 FIX 1: Explicit partnership verification column for non-demo venues.
-- Non-demo venues cannot have Instant Booking activated (even by AAL2 Super Admin)
-- until partner_verified = true.
alter table public.venues
  add column if not exists partner_verified boolean not null default false;

-- Enforce partnership authorisation inside set_venue_instant_booking().
create or replace function public.set_venue_instant_booking(
  p_venue uuid,
  p_enabled boolean,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  v_is_demo boolean;
  v_partner_verified boolean;
begin
  if not public.is_aal2() then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if pg_catalog.length(cleaned_reason) not between 3 and 500 then
    raise exception 'Audit reason must be between 3 and 500 characters';
  end if;

  select is_demo, partner_verified into v_is_demo, v_partner_verified
    from public.venues where id = p_venue for update;
  if not found then
    raise exception 'Unknown venue';
  end if;

  if coalesce(p_enabled, false) = true and not coalesce(v_is_demo, false) and not coalesce(v_partner_verified, false) then
    raise exception 'partnership_unverified' using errcode = '42501';
  end if;

  update public.venues
    set instant_booking_enabled = coalesce(p_enabled, false)
    where id = p_venue;

  insert into public.platform_events (actor, action, subject, venue, reason)
  values (auth.uid(), 'edit', null, p_venue,
    (case when coalesce(p_enabled, false) then '[INSTANT ON] ' else '[INSTANT OFF] ' end) || cleaned_reason);
end;
$$;

revoke all on function public.set_venue_instant_booking(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.set_venue_instant_booking(uuid, boolean, text) to authenticated;

-- P0 FIX 2: request_booking() NEVER returns a historical pending booking or a
-- different overlapping reservation as if a new instant confirmation succeeded.
-- Identical idempotent replay succeeds ONLY for matching submission_key + details.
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
  target public.court_slots%rowtype;
  v_venue uuid;
  v_venue_name text;
  v_court_name text;
  v_instant_enabled boolean;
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

  -- 1. Strict same-key idempotency check ONLY.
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

  -- 2. Serialize same-player overlap checks on the same court.
  --    REJECT any conflicting overlapping active booking instead of silently returning it.
  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':' || target.court_id::text, 0));
  if exists (
    select 1 from public.bookings
    where player_id = actor
      and court_id = target.court_id
      and status in ('pending', 'confirmed')
      and starts_at < new_end
      and (starts_at + make_interval(mins => minutes)) > target.starts_at
  ) then
    raise exception 'overlap_existing';
  end if;

  -- 3. Verify venue eligibility, price & lock all consecutive blocks atomically.
  select c.price_pkr::bigint * (p_minutes / 30), c.venue_id, c.name, v.name, v.instant_booking_enabled
    into total, v_venue, v_court_name, v_venue_name, v_instant_enabled
    from public.courts c
    join public.venues v on v.id = c.venue_id
    where c.id = target.court_id
    for share of c, v;

  if not coalesce(v_instant_enabled, false) then
    raise exception 'instant_booking_disabled';
  end if;

  available := public.lock_booking_slots(target.court_id, target.starts_at, p_minutes);
  if target.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if not available then raise exception 'conflict'; end if;
  if total is distinct from p_quote then raise exception 'price_changed'; end if;

  -- 4. Create confirmed reservation & reserve every required 30-min block atomically.
  insert into public.bookings(player_id, submission_key, court_id, starts_at, minutes, quote_pkr, status)
    values (actor, p_key, target.court_id, target.starts_at, p_minutes, total, 'confirmed')
    returning id into result;

  update public.court_slots
    set booking_id = result
    where court_id = target.court_id
      and starts_at >= target.starts_at and starts_at < new_end
      and not blocked and booking_id is null;
  get diagnostics allocated = row_count;
  if allocated <> p_minutes / 30 then
    raise exception 'conflict';
  end if;

  insert into public.notifications (user_id, kind, title, body, href)
    values (actor, 'booking_confirmed', 'Booking confirmed: ' || v_venue_name,
      v_court_name || ' · ' || p_minutes || ' min · PKR ' || total::text || ' (pay at venue).',
      '/bookings?ref=' || result::text);

  insert into public.notifications (user_id, kind, title, body, href)
    select m.user_id, 'manager_booking', 'New instant booking: ' || v_court_name,
      v_venue_name || ' · ' || p_minutes || ' min · PKR ' || total::text || ' confirmed.',
      '/manager/requests?venue=' || v_venue::text || '&ref=' || result::text
    from public.venue_memberships m
    where m.venue_id = v_venue and m.user_id <> actor;

  return result;
exception
  when unique_violation then
    select * into previous
      from public.bookings
      where player_id = actor and submission_key = p_key;
    if previous.id is not null
       and previous.court_id = target.court_id
       and previous.starts_at = target.starts_at
       and previous.minutes = p_minutes
       and previous.quote_pkr = p_quote then
      return previous.id;
    end if;
    raise exception 'conflict';
end;
$$;

commit;
