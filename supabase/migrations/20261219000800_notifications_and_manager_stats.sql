begin;

-- 1. Lightweight database-backed in-app notifications (zero external cost, zero SMS/push).
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('booking_confirmed','booking_cancelled','manager_booking','venue_decision','account')),
  title text not null check (length(trim(title)) between 1 and 140),
  body text not null check (length(trim(body)) between 1 and 400),
  href text check (href is null or (href like '/%' and length(href) <= 200)),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant select on public.notifications to authenticated;

drop policy if exists notifications_own_read on public.notifications;
create policy notifications_own_read on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

create or replace function public.mark_notification_read(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized'; end if;
  update public.notifications
    set read_at = coalesce(read_at, now())
    where id = p_id and user_id = auth.uid();
end;
$$;

create or replace function public.mark_all_notifications_read()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'unauthorized'; end if;
  update public.notifications
    set read_at = now()
    where user_id = auth.uid() and read_at is null;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
revoke all on function public.mark_all_notifications_read() from public, anon, authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- 2. Manager operational KPI summary RPC (strictly scoped to assigned venue managers).
create or replace function public.manager_venue_summary(p_venue uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  today_pkt date := (statement_timestamp() at time zone 'Asia/Karachi')::date;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if not exists (
    select 1 from public.venue_memberships m
    where m.user_id = actor and m.venue_id = p_venue
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'today_confirmed', (
      select count(*) from public.bookings b
      join public.courts c on c.id = b.court_id
      where c.venue_id = p_venue
        and b.status = 'confirmed'
        and (b.starts_at at time zone 'Asia/Karachi')::date = today_pkt
    ),
    'upcoming_confirmed', (
      select count(*) from public.bookings b
      join public.courts c on c.id = b.court_id
      where c.venue_id = p_venue
        and b.status = 'confirmed'
        and b.starts_at >= clock_timestamp()
    ),
    'pending_legacy', (
      select count(*) from public.bookings b
      join public.courts c on c.id = b.court_id
      where c.venue_id = p_venue
        and b.status = 'pending'
    ),
    'estimated_revenue_pkr', coalesce((
      select sum(b.quote_pkr) from public.bookings b
      join public.courts c on c.id = b.court_id
      where c.venue_id = p_venue
        and b.status = 'confirmed'
        and b.starts_at >= date_trunc('month', statement_timestamp() at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'
    ), 0),
    'open_slots_today', (
      select count(*) from public.court_slots cs
      join public.courts c on c.id = cs.court_id
      where c.venue_id = p_venue
        and not cs.blocked
        and cs.booking_id is null
        and cs.starts_at >= clock_timestamp()
        and (cs.starts_at at time zone 'Asia/Karachi')::date = today_pkt
    )
  );
end;
$$;

revoke all on function public.manager_venue_summary(uuid) from public, anon, authenticated;
grant execute on function public.manager_venue_summary(uuid) to authenticated;

-- 3. Emit instant booking notifications inside request_booking().
create or replace function public.request_booking(
  p_slot uuid,
  p_minutes integer,
  p_quote bigint,
  p_key uuid
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  previous public.bookings%rowtype;
  existing_active uuid;
  target public.court_slots%rowtype;
  v_venue uuid;
  v_venue_name text;
  v_court_name text;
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

  perform pg_advisory_xact_lock(hashtextextended(actor::text || ':' || target.court_id::text, 0));
  select id into existing_active
    from public.bookings
    where player_id = actor and court_id = target.court_id
      and status in ('pending', 'confirmed')
      and starts_at < new_end and (starts_at + make_interval(mins => minutes)) > target.starts_at
    limit 1;
  if existing_active is not null then return existing_active; end if;

  select c.price_pkr::bigint * (p_minutes / 30), c.venue_id, c.name, v.name
    into total, v_venue, v_court_name, v_venue_name
    from public.courts c
    join public.venues v on v.id = c.venue_id
    where c.id = target.court_id
    for share of c;

  available := public.lock_booking_slots(target.court_id, target.starts_at, p_minutes);
  if target.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if not available then raise exception 'conflict'; end if;
  if total is distinct from p_quote then raise exception 'price_changed'; end if;

  insert into public.bookings(player_id, submission_key, court_id, starts_at, minutes, quote_pkr, status)
    values (actor, p_key, target.court_id, target.starts_at, p_minutes, total, 'confirmed')
    returning id into result;

  update public.court_slots
    set booking_id = result
    where court_id = target.court_id
      and starts_at >= target.starts_at and starts_at < new_end
      and not blocked and booking_id is null;
  get diagnostics allocated = row_count;
  if allocated <> p_minutes / 30 then raise exception 'conflict'; end if;

  -- Player confirmation notification
  insert into public.notifications (user_id, kind, title, body, href)
  values (
    actor,
    'booking_confirmed',
    'Booking confirmed: ' || v_venue_name,
    v_court_name || ' · ' || p_minutes || ' min · PKR ' || total::text || ' (pay at venue).',
    '/bookings?ref=' || result::text
  );

  -- Assigned venue managers incoming reservation notification
  insert into public.notifications (user_id, kind, title, body, href)
  select m.user_id,
    'manager_booking',
    'New instant booking: ' || v_court_name,
    v_venue_name || ' · ' || p_minutes || ' min · PKR ' || total::text || ' confirmed.',
    '/manager/requests?venue=' || v_venue::text || '&ref=' || result::text
  from public.venue_memberships m
  where m.venue_id = v_venue and m.user_id <> actor;

  return result;
exception
  when unique_violation then
    select id into existing_active
      from public.bookings
      where player_id = actor and court_id = target.court_id
        and status in ('pending', 'confirmed')
        and starts_at < new_end and (starts_at + make_interval(mins => minutes)) > target.starts_at
      limit 1;
    if existing_active is not null then return existing_active; end if;
    raise;
end;
$$;

-- 4. Emit player cancellation notification inside cancel_booking_as_manager().
create or replace function public.cancel_booking_as_manager(p_booking uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  b public.bookings%rowtype;
  v_venue uuid;
  v_venue_name text;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if length(v_reason) < 3 or length(v_reason) > 300 then raise exception 'invalid_reason'; end if;
  select * into b from public.bookings where id = p_booking for update;
  if b.id is null then raise exception 'not_found'; end if;
  select c.venue_id, v.name into v_venue, v_venue_name
    from public.courts c join public.venues v on v.id = c.venue_id
    where c.id = b.court_id;
  if not exists (select 1 from public.venue_memberships m where m.user_id = actor and m.venue_id = v_venue) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if b.status not in ('pending', 'confirmed') then raise exception 'invalid_status'; end if;
  update public.court_slots set booking_id = null where booking_id = b.id;
  update public.bookings set status = 'cancelled', cancelled_reason = v_reason, cancelled_by = actor, updated_at = now() where id = b.id;

  insert into public.notifications (user_id, kind, title, body, href)
  values (
    b.player_id,
    'booking_cancelled',
    'Booking cancelled: ' || v_venue_name,
    'Reason: ' || v_reason,
    '/bookings?ref=' || b.id::text
  );
end;
$$;

commit;
