begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  area text not null check (btrim(area) <> '')
);

-- Every membership is a manager assignment. Players need no membership.
create table public.venue_memberships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  primary key (user_id, venue_id)
);
create index venue_memberships_venue_idx on public.venue_memberships (venue_id);

alter table public.profiles enable row level security;
alter table public.venues enable row level security;
alter table public.venue_memberships enable row level security;

revoke all on public.profiles, public.venues, public.venue_memberships
  from public, anon, authenticated;
grant select on public.profiles, public.venues, public.venue_memberships
  to authenticated;

create policy read_my_profile on public.profiles
  for select to authenticated using (id = (select auth.uid()));

create policy read_my_assignments on public.venue_memberships
  for select to authenticated using (user_id = (select auth.uid()));

create policy read_assigned_venues on public.venues
  for select to authenticated using (
    exists (
      select 1 from public.venue_memberships as m
      where m.venue_id = venues.id and m.user_id = (select auth.uid())
    )
  );

-- The trigger copies only the immutable Auth ID. Signup metadata cannot grant access.
create function public.create_player_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

revoke all on function public.create_player_profile() from public, anon, authenticated;
create trigger playslot_user_created
  after insert on auth.users
  for each row execute function public.create_player_profile();

insert into public.profiles (id)
  select id from auth.users on conflict (id) do nothing;

commit;
