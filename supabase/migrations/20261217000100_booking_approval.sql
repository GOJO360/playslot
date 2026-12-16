begin;

-- A random public reference identifies a start without exposing private court IDs.
alter table public.court_slots add column slot_ref uuid not null default gen_random_uuid() unique;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.profiles(id),
  submission_key uuid not null,
  court_id uuid not null,
  starts_at timestamptz not null,
  minutes integer not null check (minutes in (30, 60, 90)),
  quote_pkr bigint not null check (quote_pkr > 0),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (player_id, submission_key),
  unique (id, court_id),
  foreign key (court_id, starts_at) references public.court_slots(court_id, starts_at)
);
create index bookings_player_history on public.bookings (player_id, created_at desc);
create index bookings_court_queue on public.bookings (court_id, starts_at);
alter table public.bookings enable row level security;
-- All reads and writes go through the scoped routines below.
revoke all on public.bookings from public, anon, authenticated;

alter table public.court_slots
  add column booking_id uuid,
  add constraint allocation_same_court foreign key (booking_id, court_id)
    references public.bookings(id, court_id),
  add constraint no_blocked_reservation check (not blocked or booking_id is null);
create index slot_allocation on public.court_slots (booking_id) where booking_id is not null;
-- Part 4A only grants UPDATE(blocked) and INSERT(court_id, starts_at, ends_at).
-- Keep the allocation and the public reference outside those column grants.

create function public.booking_options(p_date date)
returns table (
  venue_name text, area text, court_name text, sport text, price_pkr integer,
  starts_at timestamptz, ends_at timestamptz, slot_ref uuid, max_minutes integer
)
language sql stable security definer set search_path = ''
as $$
  select v.name, v.area, c.name, c.sport, c.price_pkr, s.starts_at, s.ends_at, s.slot_ref,
    case when n.starts_at is null then 30 when last_slot.starts_at is null then 60 else 90 end
  from public.court_slots s
  join public.courts c on c.id = s.court_id
  join public.venues v on v.id = c.venue_id
  left join public.court_slots n on n.court_id = s.court_id and n.starts_at = s.ends_at
    and not n.blocked and n.booking_id is null
  left join public.court_slots last_slot on last_slot.court_id = n.court_id
    and last_slot.starts_at = n.ends_at and not last_slot.blocked and last_slot.booking_id is null
  where s.play_date = p_date and not s.blocked and s.booking_id is null and s.starts_at > now()
  order by s.starts_at, v.name, c.name, c.id;
$$;

-- Preserve the original public function's call and result shape.
create or replace function public.open_slots(p_date date)
returns table (
  venue_name text, area text, court_name text, sport text,
  price_pkr integer, starts_at timestamptz, ends_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select o.venue_name, o.area, o.court_name, o.sport, o.price_pkr, o.starts_at, o.ends_at
  from public.booking_options(p_date) o;
$$;

-- Internal helper. Lock every row, including occupied rows, in ascending order.
-- The 30-minute grid and primary key make the exact count a continuity check.
create function public.lock_booking_slots(p_court uuid, p_start timestamptz, p_minutes integer)
returns boolean language plpgsql set search_path = ''
as $$
declare
  slot record;
  available boolean := true;
  blocks integer := 0;
begin
  for slot in
    select blocked, booking_id from public.court_slots
    where court_id = p_court and starts_at >= p_start
      and starts_at < p_start + p_minutes * interval '1 minute'
    order by starts_at for update
  loop
    blocks := blocks + 1;
    if slot.blocked or slot.booking_id is not null then available := false; end if;
  end loop;
  return available and blocks = p_minutes / 30;
end;
$$;

create function public.request_booking(
  p_slot uuid, p_minutes integer, p_quote bigint, p_key uuid
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  previous public.bookings%rowtype;
  target public.court_slots%rowtype;
  total bigint;
  result uuid;
  available boolean;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if p_key is null or p_slot is null or p_minutes is null or p_minutes not in (30,60,90)
     or p_quote is null or p_quote <= 0 then raise exception 'invalid'; end if;

  -- Serialize duplicate submissions before checking availability. Even a retry
  -- after approval, cancellation or expiry returns the original request.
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
end;
$$;

create function public.review_booking(p_booking uuid, p_venue uuid, p_action text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  b public.bookings%rowtype;
  total bigint;
  available boolean;
  allocated integer;
begin
  if actor is null or p_action is null or p_action not in ('approve','decline')
    then raise exception 'invalid'; end if;

  select * into b from public.bookings where id = p_booking for update;
  -- Hold the assignment and current price through commit, including time
  -- waiting on a concurrent approval, cancellation or calendar change.
  select c.price_pkr::bigint * (b.minutes / 30) into total
    from public.courts c join public.venue_memberships m on c.venue_id = m.venue_id
    where c.id = b.court_id and c.venue_id = p_venue and m.user_id = actor
    for share of c, m;
  if not found then raise exception 'forbidden'; end if;
  if b.status <> 'pending' then raise exception 'already_decided'; end if;
  if b.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if p_action = 'decline' then
    update public.bookings set status = 'declined', updated_at = clock_timestamp() where id = b.id;
    return;
  end if;

  available := public.lock_booking_slots(b.court_id, b.starts_at, b.minutes);
  if b.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if total <> b.quote_pkr then raise exception 'price_changed'; end if;
  if not available then raise exception 'conflict'; end if;

  update public.court_slots set booking_id = b.id
    where court_id = b.court_id and starts_at >= b.starts_at
      and starts_at < b.starts_at + b.minutes * interval '1 minute'
      and not blocked and booking_id is null;
  get diagnostics allocated = row_count;
  if allocated <> b.minutes / 30 then raise exception 'conflict'; end if;
  update public.bookings set status = 'confirmed', updated_at = clock_timestamp() where id = b.id;
end;
$$;

create function public.cancel_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings%rowtype;
  released integer;
begin
  select * into b from public.bookings
    where id = p_booking and player_id = auth.uid() for update;
  if not found then raise exception 'forbidden'; end if;
  if b.status not in ('pending','confirmed') then raise exception 'already_decided'; end if;
  if b.status = 'confirmed' then
    perform 1 from public.court_slots where booking_id = b.id order by starts_at for update;
  end if;
  if b.starts_at <= clock_timestamp() then raise exception 'expired'; end if;
  if b.status = 'confirmed' then
    update public.court_slots set booking_id = null where booking_id = b.id;
    get diagnostics released = row_count;
    if released <> b.minutes / 30 then raise exception 'conflict'; end if;
  end if;
  update public.bookings set status = 'cancelled', updated_at = clock_timestamp() where id = b.id;
end;
$$;

-- No scheduled job is needed to age a request. The same projection is used
-- by the player's history and the assigned manager's queue.
create function public.booking_history(p_venue uuid default null)
returns table (
  id uuid, venue_name text, area text, court_name text, sport text,
  starts_at timestamptz, minutes integer, quote_pkr bigint, status text,
  created_at timestamptz, can_cancel boolean
)
language sql stable security definer set search_path = ''
as $$
  select b.id, v.name, v.area, c.name, c.sport, b.starts_at, b.minutes, b.quote_pkr,
    case
      when b.status = 'pending' and b.starts_at <= now() then 'expired'
      when b.status = 'confirmed' and b.starts_at + b.minutes * interval '1 minute' <= now()
        then 'completed'
      else b.status
    end as effective_status,
    b.created_at, p_venue is null and b.status in ('pending','confirmed') and b.starts_at > now()
  from public.bookings b
  join public.courts c on b.court_id = c.id
  join public.venues v on v.id = c.venue_id
  where (p_venue is null and b.player_id = (select auth.uid()))
     or (v.id = p_venue and exists (
       select 1 from public.venue_memberships m
       where m.user_id = (select auth.uid()) and m.venue_id = v.id
     ))
  order by (p_venue is not null and b.status = 'pending' and b.starts_at > now()) desc,
    b.created_at desc, b.id;
$$;

revoke all on function public.lock_booking_slots(uuid, timestamptz, integer),
  public.booking_options(date), public.request_booking(uuid, integer, bigint, uuid),
  public.review_booking(uuid, uuid, text), public.cancel_booking(uuid),
  public.booking_history(uuid) from public, anon, authenticated;
grant execute on function public.booking_options(date) to anon, authenticated;
grant execute on function public.request_booking(uuid, integer, bigint, uuid),
  public.review_booking(uuid, uuid, text), public.cancel_booking(uuid),
  public.booking_history(uuid) to authenticated;

commit;
