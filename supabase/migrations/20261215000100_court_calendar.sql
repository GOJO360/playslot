begin;

create table public.courts (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues(id),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 70),
  sport text not null check (sport = btrim(sport) and char_length(sport) between 1 and 40),
  price_pkr integer not null check (price_pkr > 0)
);
create unique index courts_name_per_venue on public.courts (venue_id, lower(name));

-- A row represents a published half hour. Absence means unpublished.
create table public.court_slots (
  court_id uuid not null references public.courts(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  play_date date generated always as ((starts_at at time zone 'Asia/Karachi')::date) stored,
  blocked boolean not null default false,
  primary key (court_id, starts_at),
  check (isfinite(starts_at) and ends_at - starts_at = interval '30 minutes'),
  check (mod(extract(epoch from starts_at), 1800) = 0)
);
create index open_slots_by_day on public.court_slots (play_date, starts_at) where not blocked;

alter table public.courts enable row level security;
alter table public.court_slots enable row level security;
revoke all on public.courts, public.court_slots from public, anon, authenticated;
grant select, insert (venue_id, name, sport, price_pkr), update (name, sport, price_pkr)
  on public.courts to authenticated;
grant select, insert (court_id, starts_at, ends_at), update (blocked)
  on public.court_slots to authenticated;

-- WITH CHECK defaults to USING for these ALL policies. The column grants
-- disallow deleting, moving a court, changing slot times or replacing IDs.
create policy manage_assigned_courts on public.courts for all to authenticated
  using (exists (
    select 1 from public.venue_memberships m
    where m.venue_id = courts.venue_id and m.user_id = (select auth.uid())
  ));

-- The courts lookup itself runs under the assigned-courts policy.
create policy manage_assigned_slots on public.court_slots for all to authenticated
  using (exists (select 1 from public.courts c where c.id = court_slots.court_id));

-- Minutes after Karachi midnight, end exclusive. 1440 ends at next midnight.
create function public.publish_slots(p_court uuid, p_date date, p_start integer, p_end integer)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  inserted integer;
begin
  if p_date is null or not isfinite(p_date) or p_start is null or p_end is null
     or p_start < 0 or p_start >= p_end or p_end > 1440
     or p_start % 30 <> 0 or p_end % 30 <> 0 then
    raise exception 'Choose a date and a valid half-hour range' using errcode = '22023';
  end if;
  if not exists (select 1 from public.courts where id = p_court) then
    raise exception 'Court access denied' using errcode = '42501';
  end if;

  insert into public.court_slots (court_id, starts_at, ends_at)
    select p_court, t, t + interval '30 minutes'
    from (
      select (p_date + n * interval '1 minute') at time zone 'Asia/Karachi' as t
      from generate_series(p_start, p_end - 30, 30) as n
    ) blocks
    order by t
    on conflict (court_id, starts_at) do nothing;
  get diagnostics inserted = row_count;
  return inserted;
end;
$$;
revoke all on function public.publish_slots(uuid, date, integer, integer) from public, anon, authenticated;
grant execute on function public.publish_slots(uuid, date, integer, integer) to authenticated;

-- The only public calendar read. No IDs, memberships, hidden times or raw
-- venue access. Price is the court's current price per 30-minute block.
create function public.open_slots(p_date date)
returns table (
  venue_name text, area text, court_name text, sport text,
  price_pkr integer, starts_at timestamptz, ends_at timestamptz
)
language sql stable security definer set search_path = ''
as $$
  select v.name, v.area, c.name, c.sport, c.price_pkr, s.starts_at, s.ends_at
  from public.court_slots s
  join public.courts c on c.id = s.court_id
  join public.venues v on v.id = c.venue_id
  where s.play_date = p_date and not s.blocked and s.starts_at >= now()
  order by s.starts_at, v.name, c.name, c.id;
$$;
revoke all on function public.open_slots(date) from public, anon, authenticated;
grant execute on function public.open_slots(date) to anon, authenticated;

commit;
