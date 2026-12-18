begin;

-- Dedicated platform super-admin roster (operator SQL Editor provisioning ONLY; never mutable from browser).
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_at timestamptz not null default now()
);

create table public.platform_events (
  id uuid primary key default gen_random_uuid(),
  actor uuid not null,
  action text not null check (action in ('assign', 'remove', 'edit', 'reviewer', 'revoke')),
  subject uuid,
  venue uuid,
  reason text not null check (length(trim(reason)) between 3 and 500),
  happened_at timestamptz not null default clock_timestamp()
);

alter table public.platform_admins enable row level security;
alter table public.platform_events enable row level security;
revoke all on public.platform_admins, public.platform_events from public, anon, authenticated;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins a
    join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;

-- Super admins can also review venue applications; reviewers remain strictly scoped to venue review only.
create or replace function public.can_review()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_reviewers r
    join auth.users u on u.id = r.user_id
    where r.user_id = auth.uid()
      and u.email_confirmed_at is not null
  )
  or public.is_platform_admin();
$$;

-- Update decide_owner_v2 so confirmed platform_admins can also lock and decide applications atomically.
create or replace function public.decide_owner_v2(
  application uuid,
  outcome text,
  verified boolean,
  p_reason text,
  expected_version integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.owner_requests;
  v uuid;
  cleaned_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  has_lock boolean := false;
begin
  perform 1 from public.platform_reviewers where user_id = auth.uid() for share;
  if found then
    has_lock := true;
  else
    perform 1 from public.platform_admins where user_id = auth.uid() for share;
    if found then
      has_lock := true;
    end if;
  end if;

  if not has_lock or not public.can_review() then
    raise insufficient_privilege;
  end if;

  if outcome not in ('approved', 'declined', 'info_requested') then
    raise exception 'Invalid decision outcome';
  end if;

  if pg_catalog.length(cleaned_reason) not between 3 and 500 then
    raise exception 'Decision reason must be between 3 and 500 characters';
  end if;

  select * into strict r
    from public.owner_requests
    where id = application
      and status in ('pending', 'info_requested')
    for update;

  if expected_version is not null and r.version <> expected_version then
    raise exception 'Stale application state' using errcode = '40001';
  end if;

  if r.applicant = auth.uid() then
    raise insufficient_privilege;
  end if;

  if outcome = 'approved' then
    if verified is not true then
      raise exception 'Complete all verification checks before approval';
    end if;

    if not exists (
      select 1 from auth.users
      where id = r.applicant and email_confirmed_at is not null
    ) then
      raise exception 'Applicant email is not confirmed';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(lower(trim(r.name))));
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(lower(trim(r.name)) || '|' || lower(trim(r.area))));

    if exists (
      select 1 from public.venues
      where lower(trim(name)) = lower(trim(r.name))
    ) or exists (
      select 1 from public.venue_directory d
      where lower(trim(d.name)) = lower(trim(r.name))
         or lower(trim(d.address)) = lower(trim(r.address))
    ) then
      raise exception 'Manual claim workflow required for existing venue or directory match';
    end if;

    insert into public.venues (name, area)
      values (trim(r.name), trim(r.area))
      returning id into v;

    insert into public.venue_memberships (user_id, venue_id)
      values (r.applicant, v);

    update public.owner_requests
      set status = 'approved',
          review_note = cleaned_reason,
          version = version + 1,
          updated_at = now()
      where id = r.id;

    insert into public.owner_decisions (request_id, reviewer, decision, venue_id, reason, application_version, evidence_checked)
      values (application, auth.uid(), 'approved', v, cleaned_reason, r.version, true);

    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id)
      values (application, auth.uid(), 'approved', cleaned_reason, v);

  elsif outcome = 'declined' then
    update public.owner_requests
      set status = 'declined',
          review_note = cleaned_reason,
          version = version + 1,
          updated_at = now()
      where id = r.id;

    insert into public.owner_decisions (request_id, reviewer, decision, venue_id, reason, application_version, evidence_checked)
      values (application, auth.uid(), 'declined', null, cleaned_reason, r.version, false);

    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id)
      values (application, auth.uid(), 'declined', cleaned_reason, null);

  elsif outcome = 'info_requested' then
    update public.owner_requests
      set status = 'info_requested',
          review_note = cleaned_reason,
          version = version + 1,
          updated_at = now()
      where id = r.id;

    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id)
      values (application, auth.uid(), 'info_requested', cleaned_reason, null);
  end if;

  return v;
end;
$$;

-- Super-admin overview: bounded user, bookable venue, and recent platform audit feed.
create or replace function public.platform_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    raise insufficient_privilege;
  end if;

  return jsonb_build_object(
    'users', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', u.id,
          'email', u.email,
          'confirmed', u.email_confirmed_at is not null,
          'admin', a.user_id is not null,
          'reviewer', r.user_id is not null
        )
        order by u.email
      )
      from (select id, email, email_confirmed_at from auth.users order by email asc, id asc limit 200) u
      left join public.platform_admins a on a.user_id = u.id
      left join public.platform_reviewers r on r.user_id = u.id
    ), '[]'::jsonb),
    'venues', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', v.id,
          'name', v.name,
          'area', v.area,
          'managers', array(select user_id from public.venue_memberships where venue_id = v.id order by user_id)
        )
        order by v.name
      )
      from public.venues v
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(e)
      from (
        select id, action, actor, subject, venue, reason, happened_at
        from public.platform_events
        order by happened_at desc
        limit 30
      ) e
    ), '[]'::jsonb)
  );
end;
$$;

-- Audited super-admin changes: manage reviewer access, bookable venue details, and manager assignments.
-- Never grants or revokes platform_admins (SQL Editor only).
create or replace function public.platform_change(
  operation text,
  person uuid,
  place uuid,
  title text,
  district text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  cleaned_title text := pg_catalog.btrim(coalesce(title, ''));
  cleaned_district text := pg_catalog.btrim(coalesce(district, ''));
begin
  perform 1 from public.platform_admins where user_id = auth.uid() for share;
  if not found or not public.is_platform_admin() then
    raise insufficient_privilege;
  end if;

  if pg_catalog.length(cleaned_reason) not between 3 and 500 then
    raise exception 'Audit reason must be between 3 and 500 characters';
  end if;

  if operation = 'edit' then
    if person is not null or place is null
       or pg_catalog.length(cleaned_title) not between 2 and 80
       or pg_catalog.length(cleaned_district) not between 2 and 60 then
      raise exception 'Invalid venue details';
    end if;

    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(lower(cleaned_title)));
    if exists (
      select 1 from public.venues
      where id <> place
        and lower(trim(name)) = lower(cleaned_title)
        and lower(trim(area)) = lower(cleaned_district)
    ) then
      raise exception 'Duplicate venue name and area';
    end if;

    update public.venues
      set name = cleaned_title,
          area = cleaned_district
      where id = place;
    if not found then
      raise exception 'Unknown venue';
    end if;

  else
    if person is null
       or person = auth.uid()
       or exists (select 1 from public.platform_admins where user_id = person) then
      raise insufficient_privilege;
    end if;

    if operation in ('assign', 'reviewer') and not exists (
      select 1 from auth.users
      where id = person and email_confirmed_at is not null
    ) then
      raise exception 'Target account email is not confirmed';
    end if;

    if operation = 'assign' then
      if place is null or not exists (select 1 from public.venues where id = place) then
        raise exception 'Unknown venue';
      end if;
      insert into public.venue_memberships (user_id, venue_id)
        values (person, place);

    elsif operation = 'remove' then
      if place is null then
        raise exception 'Unknown venue';
      end if;
      delete from public.venue_memberships
        where user_id = person and venue_id = place;
      if not found then
        raise exception 'Missing venue assignment';
      end if;

    elsif operation = 'reviewer' and place is null then
      insert into public.platform_reviewers (user_id)
        values (person);

    elsif operation = 'revoke' and place is null then
      delete from public.platform_reviewers
        where user_id = person;
      if not found then
        raise exception 'Missing reviewer assignment';
      end if;

    else
      raise exception 'Invalid operation';
    end if;
  end if;

  insert into public.platform_events (actor, action, subject, venue, reason)
    values (auth.uid(), operation, person, place, cleaned_reason);
end;
$$;

revoke all on function
  public.is_platform_admin(),
  public.platform_overview(),
  public.platform_change(text, uuid, uuid, text, text, text)
  from public, anon, authenticated;

grant execute on function
  public.is_platform_admin(),
  public.platform_overview(),
  public.platform_change(text, uuid, uuid, text, text, text)
  to authenticated;

commit;
