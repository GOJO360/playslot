create table public.owner_requests (
 id uuid primary key default gen_random_uuid(),
 applicant uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 name text not null check (length(trim(name)) between 2 and 80),
 area text not null check (length(trim(area)) between 2 and 60),
 address text not null check (length(trim(address)) between 6 and 180),
 sport text not null check (length(trim(sport)) between 2 and 40),
 status text not null default 'pending' check(status in ('pending','approved','declined')),
 created_at timestamptz not null default now()
);
create unique index one_pending_venue_per_owner on public.owner_requests(applicant) where status='pending';
alter table public.owner_requests enable row level security;
revoke all on public.owner_requests from public, anon, authenticated;
grant select,insert(name,area,address,sport) on public.owner_requests to authenticated;
create policy own_submissions on public.owner_requests for select to authenticated using (applicant=(select auth.uid()));
create policy submit_venue on public.owner_requests for insert to authenticated with check (applicant=(select auth.uid()) and status='pending');

-- Operator only. Verify the business, address and applicant independently before calling.
create function public.accept_new_venue(request_id uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare r public.owner_requests; v uuid;
begin
 select * into strict r from public.owner_requests where id=request_id and status='pending' for update;
 if exists(select 1 from public.venues where lower(trim(name))=lower(trim(r.name)) and lower(trim(area))=lower(trim(r.area)))
 then raise exception 'Review existing venue separately'; end if;
 insert into public.venues(name,area) values(trim(r.name),trim(r.area)) returning id into v;
 insert into public.venue_memberships(user_id,venue_id) values(r.applicant,v);
 update public.owner_requests set status='approved' where id=r.id;
 return v;
end $$;
revoke execute on function public.accept_new_venue(uuid) from public, anon, authenticated;
