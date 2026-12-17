-- Run in a local operator SQL session after the README's two-user setup.
-- The fixtures and role changes are rolled back, including on a test failure.
begin;
set local time zone 'UTC';
do $$
declare
  manager uuid;
  player uuid;
begin
  select id into strict manager from auth.users where email = 'manager@example.test';
  select id into strict player from auth.users where email = 'player@example.test';
  perform set_config('test.manager', manager::text, true);
  perform set_config('test.player', player::text, true);
end;
$$;

-- An operator creates a real second court with a real blocked slot.
insert into public.courts(id, venue_id, name, sport, price_pkr) values (
  '26fc873a-8980-4f0f-8b10-5a7adb84dd01', 'b53d722c-5400-4153-bfe8-c4121a5ec502',
  'Foreign fixture', 'Tennis', 2300
);
insert into public.court_slots (court_id, starts_at, ends_at, blocked)
values ('26fc873a-8980-4f0f-8b10-5a7adb84dd01', '2090-06-10 19:00Z', '2090-06-10 19:30Z', true);

set local role authenticated;
select set_config('request.jwt.claim.sub', current_setting('test.manager'), true);
do $$
declare
  own uuid;
  other_id constant uuid := '26fc873a-8980-4f0f-8b10-5a7adb84dd01';
  day constant date := '2090-06-11';
begin
  insert into public.courts(venue_id,name,sport,price_pkr)
    values ('b53d722c-5400-4153-bfe8-c4121a5ec501','Calendar fixture','Padel',1500)
    returning id into own;
  perform set_config('test.own', own::text, true);
  update public.courts set price_pkr=1800 where id=own;
  if public.publish_slots(own, day, 0, 60) <> 2 then raise exception 'Expected two slots'; end if;
  if not exists (select from public.court_slots where court_id=own and play_date=day
      and starts_at='2090-06-10 19:00Z' and ends_at='2090-06-10 19:30Z') then
    raise exception 'Karachi midnight conversion failed';
  end if;
  update public.court_slots set blocked=true where court_id=own and starts_at='2090-06-10 19:00Z';
  if public.publish_slots(own, day, 0, 60) <> 0 then raise exception 'Repeat inserted rows'; end if;
  if public.publish_slots(own, day, 30, 90) <> 1 then raise exception 'Overlap failed'; end if;
  if (select count(*) from public.court_slots where court_id=own) <> 3
     or (select count(*) from public.court_slots where court_id=own and blocked) <> 1
    then raise exception 'Lost block or duplicated times'; end if;

  begin
    perform public.publish_slots(own, day, 15, 75);
    raise exception 'Off-grid times accepted';
  exception when invalid_parameter_value then null;
  end;

  if exists (select from public.courts where id=other_id) then raise exception 'Foreign court visible'; end if;
  update public.courts set price_pkr=1 where id=other_id;
  if found then raise exception 'Foreign edit accepted'; end if;
  update public.court_slots set blocked=false where court_id=other_id;
  if found then raise exception 'Foreign reopen accepted'; end if;
  begin
    insert into public.courts(venue_id,name,sport,price_pkr)
      values ('b53d722c-5400-4153-bfe8-c4121a5ec502','Denied','Padel',100);
    raise exception 'Foreign creation accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.publish_slots(other_id, day, 90, 120);
    raise exception 'Foreign publish accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.court_slots(court_id, starts_at, ends_at)
      values (other_id,'2090-06-10 20:00Z','2090-06-10 20:30Z');
    raise exception 'Foreign direct insert accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('test.player'), true);
do $$
begin
  if exists (select from public.courts) or exists (select from public.court_slots)
     or exists (select from public.venues) then raise exception 'Private data exposed'; end if;
  if exists (select from public.venue_catalogue('2090-06-11') where court_name='Foreign fixture')
    then raise exception 'Unpublished venue visible in catalogue'; end if;
  if not exists (
    select from public.venue_catalogue('2090-06-11') c
    where c.court_name='Calendar fixture' and c.price_pkr=1800
      and c.listing_ref <> 'b53d722c-5400-4153-bfe8-c4121a5ec501'
      and jsonb_array_length(c.starts)=2 and (c.starts->0->>'max_minutes')::int=60
      and (c.starts->0->>'starts_at')::timestamptz='2090-06-10 19:30Z'
      and to_jsonb(c) - array['listing_ref','venue_name','area','court_name','sport','price_pkr','starts']='{}'
      and (c.starts->0) - array['starts_at','max_minutes','slot_ref']='{}'
  ) then raise exception 'Unexpected public catalogue fields or slot data'; end if;
  if (select count(*) from public.open_slots('2090-06-11')
      where court_name='Calendar fixture' and price_pkr=1800) <> 2
     or exists (select from public.open_slots('2090-06-11')
      where court_name='Calendar fixture' and starts_at='2090-06-10 19:00Z')
    then raise exception 'Incorrect player visibility'; end if;
  begin
    perform public.publish_slots(current_setting('test.own')::uuid, '2090-06-11', 90, 120);
    raise exception 'Player publish accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', current_setting('test.manager'), true);
update public.court_slots set blocked=false where court_id=current_setting('test.own')::uuid;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
do $$
begin
  if (select count(*) from public.open_slots('2090-06-11')
      where court_name='Calendar fixture') <> 3 then raise exception 'Reopen not visible'; end if;
  if not exists (select from public.venue_catalogue('2090-06-11') where court_name='Calendar fixture'
    and jsonb_array_length(starts)=3) then raise exception 'Catalogue did not refresh'; end if;
  begin
    perform 1 from public.court_slots;
    raise exception 'Anonymous base-table read accepted';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
