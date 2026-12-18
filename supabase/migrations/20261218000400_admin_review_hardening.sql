begin;

-- Expand owner_requests with info_requested state, review/evidence notes, timestamps, and optimistic version.
alter table public.owner_requests
  drop constraint if exists owner_requests_status_check;

alter table public.owner_requests
  add constraint owner_requests_status_check
    check (status in ('pending', 'info_requested', 'approved', 'declined')),
  add column if not exists review_note text
    check (review_note is null or length(trim(review_note)) between 3 and 500),
  add column if not exists evidence_note text
    check (evidence_note is null or length(trim(evidence_note)) between 3 and 500),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists version integer not null default 1 check (version >= 1);

drop index if exists public.one_pending_venue_per_owner;
create unique index one_pending_venue_per_owner
  on public.owner_requests(applicant)
  where status in ('pending', 'info_requested');

-- Narrow privileges stay intact: authenticated users cannot directly update owner_requests.
revoke all on public.owner_requests from public, anon, authenticated;
grant select (id, applicant, name, area, address, sport, status, review_note, evidence_note, created_at, updated_at, version),
      insert (name, area, address, sport)
  on public.owner_requests to authenticated;

-- Record decision reasons and evidence attestation on owner_decisions + append-only review event log.
alter table public.owner_decisions
  add column if not exists reason text not null default '',
  add column if not exists application_version integer,
  add column if not exists evidence_checked boolean not null default false;

create table if not exists public.owner_review_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.owner_requests(id) on delete cascade,
  reviewer uuid not null,
  action text not null check (action in ('approved', 'declined', 'info_requested')),
  reason text not null check (length(trim(reason)) between 3 and 500),
  venue_id uuid,
  decided_at timestamptz not null default clock_timestamp()
);

alter table public.owner_review_events enable row level security;
revoke all on public.owner_review_events from public, anon, authenticated;

-- Applicant-only follow-up response when a reviewer requested more business details.
create or replace function public.respond_owner_request(application uuid, note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text := pg_catalog.btrim(coalesce(note, ''));
  r public.owner_requests;
begin
  if auth.uid() is null then
    raise insufficient_privilege;
  end if;
  if pg_catalog.length(cleaned) not between 3 and 500 then
    raise exception 'Response must be between 3 and 500 characters';
  end if;

  select * into strict r
    from public.owner_requests
    where id = application
      and applicant = auth.uid()
      and status = 'info_requested'
    for update;

  update public.owner_requests
    set evidence_note = cleaned,
        status = 'pending',
        version = version + 1,
        updated_at = now()
    where id = r.id;
end;
$$;

-- Paginated, minimal-field queue for explicitly authorized, confirmed platform reviewers.
create or replace function public.owner_queue_page(
  p_page integer default 1,
  p_page_size integer default 10,
  p_status text default 'all_open'
)
returns table (
  id uuid,
  name text,
  area text,
  address text,
  sport text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  version integer,
  email text,
  email_confirmed boolean,
  evidence_note text,
  review_note text,
  possible_venue_duplicate boolean,
  possible_directory_match boolean,
  possible_duplicate boolean,
  own_request boolean,
  total_count bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with bounds as (
    select
      greatest(coalesce(p_page, 1), 1) as page_num,
      least(greatest(coalesce(p_page_size, 10), 1), 25) as page_size,
      case when p_status in ('pending', 'info_requested', 'all_open') then p_status else 'all_open' end as filter_status
  ),
  filtered as (
    select
      r.id,
      r.name,
      r.area,
      r.address,
      r.sport,
      r.status,
      r.created_at,
      r.updated_at,
      r.version,
      u.email::text as email,
      (u.email_confirmed_at is not null) as email_confirmed,
      r.evidence_note,
      r.review_note,
      exists (
        select 1 from public.venues v
        where lower(trim(v.name)) = lower(trim(r.name))
      ) as possible_venue_duplicate,
      exists (
        select 1 from public.venue_directory d
        where lower(trim(d.name)) = lower(trim(r.name))
           or lower(trim(d.address)) = lower(trim(r.address))
      ) as possible_directory_match,
      (r.applicant = auth.uid()) as own_request,
      count(*) over () as total_count
    from public.owner_requests r
    join auth.users u on u.id = r.applicant
    cross join bounds b
    where public.can_review()
      and (
        (b.filter_status = 'all_open' and r.status in ('pending', 'info_requested'))
        or (b.filter_status <> 'all_open' and r.status = b.filter_status)
      )
    order by r.created_at asc, r.id asc
  )
  select
    f.id,
    f.name,
    f.area,
    f.address,
    f.sport,
    f.status,
    f.created_at,
    f.updated_at,
    f.version,
    f.email,
    f.email_confirmed,
    f.evidence_note,
    f.review_note,
    f.possible_venue_duplicate,
    f.possible_directory_match,
    (f.possible_venue_duplicate or f.possible_directory_match) as possible_duplicate,
    f.own_request,
    f.total_count
  from filtered f
  cross join bounds b
  limit (select page_size from bounds)
  offset ((select (page_num - 1) * page_size from bounds));
$$;

-- Atomic reviewer decision with reason, optimistic concurrency version check, duplicate lock, and audit log.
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
begin
  perform 1 from public.platform_reviewers where user_id = auth.uid() for share;
  if not found or not public.can_review() then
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

    -- Lock normalized venue name and area pair to serialize simultaneous approvals.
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

revoke all on function
  public.respond_owner_request(uuid, text),
  public.owner_queue_page(integer, integer, text),
  public.decide_owner_v2(uuid, text, boolean, text, integer)
  from public, anon, authenticated;

grant execute on function
  public.respond_owner_request(uuid, text),
  public.owner_queue_page(integer, integer, text),
  public.decide_owner_v2(uuid, text, boolean, text, integer)
  to authenticated;

commit;
