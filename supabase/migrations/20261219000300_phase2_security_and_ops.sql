begin;

-- 1. Serialize concurrent deletes on platform_admins so two simultaneous removals
--    can never both observe count(*) > 0 and leave zero Super Admins.
create or replace function public.protect_last_platform_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_setting('playslot.allow_last_admin_delete', true) = 'true' then
    return old;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('playslot:last_platform_admin', 0));
  if (select count(*) from public.platform_admins where user_id <> old.user_id) = 0 then
    raise exception 'cannot_remove_last_platform_admin';
  end if;
  return old;
end;
$$;

-- 2. Harden refund_ai_search() against quota manipulation & repeated refunds.
--    Because the web app avoids holding a service_role key, bound refunds per
--    user per Karachi day (max 3) under a row lock so direct RPC calls cannot
--    reset the 20/day AI quota indefinitely.
alter table public.ai_usage
  add column if not exists refund_count integer not null default 0
  check (refund_count between 0 and 3);

drop function if exists public.refund_ai_search();

create or replace function public.refund_ai_search()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  today_pkt date := (statement_timestamp() at time zone 'Asia/Karachi')::date;
  row_data public.ai_usage%rowtype;
begin
  if caller is null then return false; end if;

  select * into row_data
    from public.ai_usage
    where user_id = caller and usage_day = today_pkt
    for update;

  if not found or row_data.request_count <= 0 or row_data.refund_count >= 3 then
    return false;
  end if;

  if row_data.request_count = 1 then
    delete from public.ai_usage
      where user_id = caller and usage_day = today_pkt;
  else
    update public.ai_usage
      set request_count = request_count - 1,
          refund_count = refund_count + 1
      where user_id = caller and usage_day = today_pkt;
  end if;

  return true;
end;
$$;

revoke all on function public.refund_ai_search() from public, anon, authenticated;
grant execute on function public.refund_ai_search() to authenticated;

-- 3. Super Admin paginated, searchable, role-filtered user management RPC.
create or replace function public.admin_users_page(
  p_search text default null,
  p_role text default null,
  p_page integer default 1,
  p_page_size integer default 20
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_size integer := least(greatest(coalesce(p_page_size, 20), 1), 100);
  v_offset integer := (v_page - 1) * v_size;
  v_q text := nullif(lower(trim(coalesce(p_search, ''))), '');
  v_role text := nullif(lower(trim(coalesce(p_role, ''))), '');
  v_total bigint;
  v_items jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with enriched as (
    select
      u.id,
      u.email,
      u.email_confirmed_at,
      u.created_at,
      exists(select 1 from public.platform_admins a where a.user_id = u.id) as is_admin,
      exists(select 1 from public.platform_reviewers r where r.user_id = u.id) as is_reviewer,
      (select count(*)::integer from public.venue_memberships m where m.user_id = u.id) as managed_venues
    from auth.users u
  ),
  filtered as (
    select * from enriched
    where (v_q is null or lower(coalesce(email, '')) like '%' || v_q || '%' or id::text like '%' || v_q || '%')
      and (
        v_role is null or v_role = 'all'
        or (v_role = 'admin' and is_admin)
        or (v_role = 'reviewer' and is_reviewer)
        or (v_role = 'manager' and managed_venues > 0)
        or (v_role = 'player' and not is_admin and not is_reviewer and managed_venues = 0)
      )
  )
  select
    (select count(*) from filtered),
    coalesce((
      select jsonb_agg(to_jsonb(t))
      from (
        select * from filtered
        order by is_admin desc, is_reviewer desc, created_at desc
        limit v_size offset v_offset
      ) t
    ), '[]'::jsonb)
  into v_total, v_items;

  return jsonb_build_object(
    'total', v_total,
    'page', v_page,
    'page_size', v_size,
    'items', v_items
  );
end;
$$;

revoke all on function public.admin_users_page(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_users_page(text, text, integer, integer) to authenticated;

-- 4. Super Admin paginated cross-venue booking oversight RPC.
create or replace function public.admin_bookings_page(
  p_status text default null,
  p_page integer default 1,
  p_page_size integer default 20
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_size integer := least(greatest(coalesce(p_page_size, 20), 1), 100);
  v_offset integer := (v_page - 1) * v_size;
  v_status text := nullif(lower(trim(coalesce(p_status, ''))), '');
  v_total bigint;
  v_items jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with rows as (
    select
      b.id,
      b.status,
      b.starts_at,
      b.minutes,
      b.quote_pkr,
      b.created_at,
      v.name as venue_name,
      v.area,
      v.is_demo,
      c.name as court_name,
      c.sport,
      u.email as player_email
    from public.bookings b
    join public.courts c on c.id = b.court_id
    join public.venues v on v.id = c.venue_id
    left join auth.users u on u.id = b.player_id
    where (v_status is null or v_status = 'all' or b.status = v_status)
  )
  select
    (select count(*) from rows),
    coalesce((
      select jsonb_agg(to_jsonb(t))
      from (
        select * from rows
        order by created_at desc
        limit v_size offset v_offset
      ) t
    ), '[]'::jsonb)
  into v_total, v_items;

  return jsonb_build_object(
    'total', v_total,
    'page', v_page,
    'page_size', v_size,
    'items', v_items
  );
end;
$$;

revoke all on function public.admin_bookings_page(text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_bookings_page(text, integer, integer) to authenticated;

-- 5. Super Admin paginated audit log RPC.
create or replace function public.admin_events_page(
  p_action text default null,
  p_page integer default 1,
  p_page_size integer default 25
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_size integer := least(greatest(coalesce(p_page_size, 25), 1), 100);
  v_offset integer := (v_page - 1) * v_size;
  v_action text := nullif(lower(trim(coalesce(p_action, ''))), '');
  v_total bigint;
  v_items jsonb;
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  with rows as (
    select
      e.id,
      e.action,
      e.reason,
      e.happened_at,
      actor_u.email as actor_email,
      subj_u.email as subject_email,
      v.name as venue_name
    from public.platform_events e
    left join auth.users actor_u on actor_u.id = e.actor
    left join auth.users subj_u on subj_u.id = e.subject
    left join public.venues v on v.id = e.venue
    where (v_action is null or v_action = 'all' or e.action = v_action)
  )
  select
    (select count(*) from rows),
    coalesce((
      select jsonb_agg(to_jsonb(t))
      from (
        select * from rows
        order by happened_at desc
        limit v_size offset v_offset
      ) t
    ), '[]'::jsonb)
  into v_total, v_items;

  return jsonb_build_object(
    'total', v_total,
    'page', v_page,
    'page_size', v_size,
    'items', v_items
  );
end;
$$;

revoke all on function public.admin_events_page(text, integer, integer) from public, anon, authenticated;
grant execute on function public.admin_events_page(text, integer, integer) to authenticated;

-- 6. Manager-side booking cancellation with recorded reason & atomic slot release.
alter table public.bookings
  add column if not exists cancelled_reason text,
  add column if not exists cancelled_by uuid;

create or replace function public.cancel_booking_as_manager(
  p_booking uuid,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  b public.bookings%rowtype;
  v_venue uuid;
begin
  if actor is null then raise exception 'unauthorized'; end if;
  if length(v_reason) < 3 or length(v_reason) > 300 then
    raise exception 'invalid_reason';
  end if;

  select * into b from public.bookings where id = p_booking for update;
  if b.id is null then raise exception 'not_found'; end if;

  select venue_id into v_venue from public.courts where id = b.court_id;
  if not exists (
    select 1 from public.venue_memberships m
    where m.user_id = actor and m.venue_id = v_venue
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if b.status not in ('pending', 'confirmed') then
    raise exception 'invalid_status';
  end if;

  update public.court_slots
    set booking_id = null
    where booking_id = b.id;

  update public.bookings
    set status = 'cancelled',
        cancelled_reason = v_reason,
        cancelled_by = actor,
        updated_at = now()
    where id = b.id;
end;
$$;

revoke all on function public.cancel_booking_as_manager(uuid, text) from public, anon, authenticated;
grant execute on function public.cancel_booking_as_manager(uuid, text) to authenticated;

commit;
