-- Disposable seeded development DB only. Run as operator.
begin;
do $$
declare p uuid; m uuid; r uuid; own uuid;
begin
 select id into strict p from auth.users where email='player@example.test';
 select id into strict m from auth.users where email='manager@example.test';
 if has_function_privilege('anon','public.owner_queue()','execute')
 or has_table_privilege('authenticated','public.platform_reviewers','insert')
 then raise exception 'unsafe grants'; end if;
 perform set_config('role','authenticated',true);
 perform set_config('request.jwt.claim.sub',p::text,true);
 insert into public.owner_requests(name,area,address,sport) values('Synthetic Admin Test','Test','New location','Padel') returning id into r;
 if exists(select from public.owner_queue()) then raise exception 'player leak'; end if;
 perform set_config('request.jwt.claim.sub',m::text,true);
 begin
  perform public.decide_owner(r,'approved',true);
  raise exception 'manager escalation';
 exception when insufficient_privilege then null; end;
 insert into public.owner_requests(name,area,address,sport) values('Synthetic Other','Test','Second location','Padel') returning id into own;
 perform set_config('role','none',true);
 insert into public.platform_reviewers values(m);
 perform set_config('role','authenticated',true);
 if not exists(select from public.owner_queue() where id=r) then raise exception 'missing queue'; end if;
 begin
  perform public.decide_owner(own,'approved',true);
  raise exception 'self approval';
 exception when insufficient_privilege then null; end;
 perform public.decide_owner(r,'approved',true);
 begin
  perform public.decide_owner(r,'declined',false);
  raise exception 'replay';
 exception when no_data_found then null; end;
 perform set_config('role','none',true);
 if not exists(select from public.owner_decisions d join public.venue_memberships v using(venue_id)
 where d.request_id=r and d.reviewer=m and v.user_id=p) then raise exception 'missing audit or membership'; end if;
 delete from public.platform_reviewers where user_id=m;
 perform set_config('role','authenticated',true);
 if public.can_review() or exists(select from public.owner_queue()) then raise exception 'revoked access'; end if;
end $$;
rollback;
