begin;
create table public.platform_reviewers (
 user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.owner_decisions (
 request_id uuid primary key,
 reviewer uuid not null,
 decision text not null check(decision in ('approved','declined')),
 venue_id uuid,
 decided_at timestamptz not null default now()
);
alter table public.platform_reviewers enable row level security;
alter table public.owner_decisions enable row level security;
revoke all on public.platform_reviewers, public.owner_decisions from public, anon, authenticated;

create function public.can_review() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.platform_reviewers a join auth.users u on u.id=a.user_id
 where a.user_id=auth.uid() and u.email_confirmed_at is not null)
$$;

create function public.owner_queue() returns table (
 id uuid, name text, area text, address text, sport text, email text,
 possible_duplicate boolean, own_request boolean
) language sql stable security definer set search_path='' as $$
 select r.id,r.name,r.area,r.address,r.sport,u.email::text,
 exists(select from public.venues v where lower(trim(v.name))=lower(trim(r.name)))
 or exists(select from public.venue_directory d where lower(trim(d.name))=lower(trim(r.name))
 or lower(trim(d.address))=lower(trim(r.address))), r.applicant=auth.uid()
 from public.owner_requests r join auth.users u on u.id=r.applicant
 where public.can_review() and r.status='pending' order by r.created_at,r.id limit 100
$$;

create function public.decide_owner(application uuid, outcome text, verified boolean)
returns void language plpgsql security definer set search_path='' as $$
declare r public.owner_requests; v uuid;
begin
 perform 1 from public.platform_reviewers where user_id=auth.uid() for share;
 if not found or not public.can_review() then raise insufficient_privilege; end if;
 select * into strict r from public.owner_requests where id=application and status='pending' for update;
 if r.applicant=auth.uid() then raise insufficient_privilege; end if;
 if outcome='approved' and verified is true then
   if not exists(select from auth.users where id=r.applicant and email_confirmed_at is not null)
   or exists(select from public.venue_directory d where lower(trim(d.name))=lower(trim(r.name))
     or lower(trim(d.address))=lower(trim(r.address))) then raise exception 'Manual review required'; end if;
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(lower(trim(r.name))));
   v:=public.accept_new_venue(application);
 elsif outcome='declined' then
   update public.owner_requests set status='declined' where id=application;
 else raise exception 'Invalid decision or missing verification';
 end if;
 insert into public.owner_decisions(request_id,reviewer,decision,venue_id)
 values(application,auth.uid(),outcome,v);
end $$;
revoke all on function public.can_review(),public.owner_queue(),public.decide_owner(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.can_review(),public.owner_queue(),public.decide_owner(uuid,text,boolean) to authenticated;
commit;
