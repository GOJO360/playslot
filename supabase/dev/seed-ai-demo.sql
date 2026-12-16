-- Local development only. Synthetic venue and prices for both Ask PlaySlot examples.
begin;
insert into public.venues (id, name, area)
values ('b5357000-0000-4000-8000-000000000501', 'Demo Padel Club (synthetic)', 'Gulberg')
on conflict (id) do nothing;

insert into public.courts (id, venue_id, name, sport, price_pkr)
values ('b5357000-0000-4000-8000-000000000502', 'b5357000-0000-4000-8000-000000000501',
        'Court A', 'Padel', 1500)
on conflict (id) do nothing;

select public.publish_slots('b5357000-0000-4000-8000-000000000502',
  (now() at time zone 'Asia/Karachi')::date + 1, 1080, 1260);
commit;
