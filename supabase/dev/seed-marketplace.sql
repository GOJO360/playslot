-- Local demo only. Run after assign-manager.sql and seed-ai-demo.sql.
-- Repeating this script never reopens blocked or reserved blocks.
begin;
insert into public.venues(id, name, area) values
  ('b5357000-0000-4000-8000-000000000701', 'Demo Rally House', 'Gulberg'),
  ('b5357000-0000-4000-8000-000000000801', 'Demo Five Arena', 'DHA'),
  ('b5357000-0000-4000-8000-000000000901', 'Demo Shuttle Club', 'Johar Town')
on conflict (id) do nothing;

insert into public.courts(id, venue_id, name, sport, price_pkr) values
  ('b5357000-0000-4000-8000-000000000702','b5357000-0000-4000-8000-000000000701','Blue court','Badminton',750),
  ('b5357000-0000-4000-8000-000000000703','b5357000-0000-4000-8000-000000000701','Table 1','Table tennis',450),
  ('b5357000-0000-4000-8000-000000000802','b5357000-0000-4000-8000-000000000801','Pitch 1','Futsal',2000),
  ('b5357000-0000-4000-8000-000000000902','b5357000-0000-4000-8000-000000000901','Court 1','Badminton',600),
  ('b5357000-0000-4000-8000-000000000903','b5357000-0000-4000-8000-000000000901','Court 2','Badminton',850)
on conflict (id) do nothing;

-- Give the demo operator access to these five synthetic venues only.
insert into public.venue_memberships(user_id,venue_id)
select u.id,v.id from auth.users u cross join public.venues v
where u.email='manager@example.test' and u.email_confirmed_at is not null
and v.id in ('b5357000-0000-4000-8000-000000000501','b5357000-0000-4000-8000-000000000601',
 'b5357000-0000-4000-8000-000000000701','b5357000-0000-4000-8000-000000000801',
 'b5357000-0000-4000-8000-000000000901')
on conflict do nothing;

select public.publish_slots(c.id,(now() at time zone 'Asia/Karachi')::date + d, 960, 1380)
from public.courts c cross join generate_series(0,7) d
where c.id in ('b5357000-0000-4000-8000-000000000702','b5357000-0000-4000-8000-000000000703',
 'b5357000-0000-4000-8000-000000000802','b5357000-0000-4000-8000-000000000902',
 'b5357000-0000-4000-8000-000000000903');
-- Keep the exact Part 7 fixture for tomorrow, extend it for the demo week.
select public.publish_slots(c.id,(now() at time zone 'Asia/Karachi')::date + d, 1080, 1260)
from public.courts c cross join generate_series(0,7) d
where d <> 1 and c.id in ('b5357000-0000-4000-8000-000000000502','b5357000-0000-4000-8000-000000000602');
commit;
