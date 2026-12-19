begin;

-- 1. Persistent favourite venues per player (RLS strictly scoped to auth.uid()).
create table if not exists public.favorite_venues (
  user_id uuid not null references auth.users(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, venue_id)
);

alter table public.favorite_venues enable row level security;
revoke all on public.favorite_venues from public, anon, authenticated;
grant select on public.favorite_venues to authenticated;

drop policy if exists favorite_venues_own_read on public.favorite_venues;
create policy favorite_venues_own_read on public.favorite_venues
  for select to authenticated
  using (user_id = auth.uid());

create or replace function public.toggle_favorite_venue(p_venue uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if exists (select 1 from public.favorite_venues where user_id = actor and venue_id = p_venue) then
    delete from public.favorite_venues where user_id = actor and venue_id = p_venue;
    return false;
  else
    insert into public.favorite_venues (user_id, venue_id) values (actor, p_venue);
    return true;
  end if;
end;
$$;

revoke all on function public.toggle_favorite_venue(uuid) from public, anon, authenticated;
grant execute on function public.toggle_favorite_venue(uuid) to authenticated;

-- 2. Explicit real Instant Booking activation flag for venues.
--    Demo venues default true; real participating venues can be explicitly toggled by Super Admin.
alter table public.venues
  add column if not exists instant_booking_enabled boolean not null default true;

commit;
