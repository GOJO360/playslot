begin;
do $$
declare p uuid; m uuid; r uuid; v uuid;
begin
select id into strict p from auth.users where email='player@example.test';
select id into strict m from auth.users where email='manager@example.test';
perform set_config('role','authenticated',true);
perform set_config('request.jwt.claim.sub',p::text,true);
insert into public.owner_requests(name,area,address,sport) values ('Synthetic verification','Test','Test address','Padel') returning id into r;
if has_function_privilege('authenticated','public.accept_new_venue(uuid)','execute') or has_column_privilege('authenticated','public.owner_requests','status','insert') then raise exception 'escalation'; end if;
if exists(select from public.venue_memberships where user_id=p) then raise exception 'premature access'; end if;
perform set_config('request.jwt.claim.sub',m::text,true);
if exists(select from public.owner_requests where id=r) then raise exception 'leak'; end if;
perform set_config('role','none',true);
v:=public.accept_new_venue(r);
if not exists(select from public.venue_memberships where user_id=p and venue_id=v) then raise exception 'no assignment'; end if;
end $$;
select 'PASS private owner application, no self approval, verified new assignment' as result;
rollback;
