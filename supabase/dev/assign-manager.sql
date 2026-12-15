-- Run as the operator in a development SQL editor AFTER registering both test users.
-- Change the email below if needed. Never run this in a production database.
do $$
declare
  test_manager uuid;
begin
  select id into strict test_manager from auth.users
    where email = 'manager@example.test' and email_confirmed_at is not null;

  insert into public.venues (id, name, area) values
    ('b53d722c-5400-4153-bfe8-c4121a5ec501', 'Demo Padel Club', 'North'),
    ('b53d722c-5400-4153-bfe8-c4121a5ec502', 'Demo Sports Hall', 'South')
    on conflict (id) do nothing;

  insert into public.venue_memberships (user_id, venue_id)
    values (test_manager, 'b53d722c-5400-4153-bfe8-c4121a5ec501')
    on conflict do nothing;
end;
$$;
