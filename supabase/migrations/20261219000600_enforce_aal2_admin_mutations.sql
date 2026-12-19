begin;

-- Enforce database-level AAL2 (TOTP MFA) inside privileged mutation RPCs
-- AND preserve onboarding address, sport, and is_demo = false on real approvals.

create or replace function public.decide_owner_v2(
  application uuid,
  outcome text,
  verified boolean,
  p_reason text,
  expected_version integer default null::integer
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  r public.owner_requests;
  v uuid;
  cleaned_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  has_lock boolean := false;
begin
  if not public.is_aal2() then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  perform 1 from public.platform_reviewers where user_id = auth.uid() for share;
  if found then
    has_lock := true;
  else
    perform 1 from public.platform_admins where user_id = auth.uid() for share;
    if found then has_lock := true; end if;
  end if;
  if not has_lock or not public.can_review() then raise insufficient_privilege; end if;
  if outcome not in ('approved', 'declined', 'info_requested') then raise exception 'Invalid decision outcome'; end if;
  if pg_catalog.length(cleaned_reason) not between 3 and 500 then raise exception 'Decision reason must be between 3 and 500 characters'; end if;
  select * into strict r from public.owner_requests where id = application and status in ('pending', 'info_requested') for update;
  if expected_version is not null and r.version <> expected_version then raise exception 'Stale application state' using errcode = '40001'; end if;
  if r.applicant = auth.uid() then raise insufficient_privilege; end if;
  if outcome = 'approved' then
    if verified is not true then raise exception 'Complete all verification checks before approval'; end if;
    if not exists (select 1 from auth.users where id = r.applicant and email_confirmed_at is not null) then raise exception 'Applicant email is not confirmed'; end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(lower(trim(r.name))));
    if exists (select 1 from public.venues where lower(trim(name)) = lower(trim(r.name))) or exists (select 1 from public.venue_directory d where lower(trim(d.name)) = lower(trim(r.name)) or lower(trim(d.address)) = lower(trim(r.address))) then raise exception 'Manual claim workflow required'; end if;
    insert into public.venues (name, area, address, sport, is_demo)
      values (trim(r.name), trim(r.area), trim(r.address), trim(r.sport), false)
      returning id into v;
    insert into public.venue_memberships (user_id, venue_id) values (r.applicant, v);
    update public.owner_requests set status = 'approved', review_note = cleaned_reason, version = version + 1, updated_at = now() where id = r.id;
    insert into public.owner_decisions (request_id, reviewer, decision, venue_id, reason, application_version, evidence_checked) values (application, auth.uid(), 'approved', v, cleaned_reason, r.version, true);
    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id) values (application, auth.uid(), 'approved', cleaned_reason, v);
  elsif outcome = 'declined' then
    update public.owner_requests set status = 'declined', review_note = cleaned_reason, version = version + 1, updated_at = now() where id = r.id;
    insert into public.owner_decisions (request_id, reviewer, decision, venue_id, reason, application_version, evidence_checked) values (application, auth.uid(), 'declined', null, cleaned_reason, r.version, false);
    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id) values (application, auth.uid(), 'declined', cleaned_reason, null);
  elsif outcome = 'info_requested' then
    update public.owner_requests set status = 'info_requested', review_note = cleaned_reason, version = version + 1, updated_at = now() where id = r.id;
    insert into public.owner_review_events (request_id, reviewer, action, reason, venue_id) values (application, auth.uid(), 'info_requested', cleaned_reason, null);
  end if;
  return v;
end;
$function$;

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
set search_path to ''
as $function$
declare
  cleaned_reason text := pg_catalog.btrim(coalesce(p_reason, ''));
  cleaned_title text := pg_catalog.btrim(coalesce(title, ''));
  cleaned_district text := pg_catalog.btrim(coalesce(district, ''));
begin
  if not public.is_aal2() then
    raise exception 'mfa_required' using errcode = '42501';
  end if;
  perform 1 from public.platform_admins where user_id = auth.uid() for share;
  if not found or not public.is_platform_admin() then raise insufficient_privilege; end if;
  if pg_catalog.length(cleaned_reason) not between 3 and 500 then raise exception 'Audit reason must be between 3 and 500 characters'; end if;
  if operation = 'edit' then
    if person is not null or place is null or pg_catalog.length(cleaned_title) not between 2 and 80 or pg_catalog.length(cleaned_district) not between 2 and 60 then raise exception 'Invalid venue details'; end if;
    update public.venues set name = cleaned_title, area = cleaned_district where id = place;
    if not found then raise exception 'Unknown venue'; end if;
  else
    if person is null or person = auth.uid() or exists (select 1 from public.platform_admins where user_id = person) then raise insufficient_privilege; end if;
    if operation = 'assign' then insert into public.venue_memberships (user_id, venue_id) values (person, place);
    elsif operation = 'remove' then delete from public.venue_memberships where user_id = person and venue_id = place;
    elsif operation = 'reviewer' and place is null then insert into public.platform_reviewers (user_id) values (person);
    elsif operation = 'revoke' and place is null then delete from public.platform_reviewers where user_id = person;
    else raise exception 'Invalid operation'; end if;
  end if;
  insert into public.platform_events (actor, action, subject, venue, reason) values (auth.uid(), operation, person, place, cleaned_reason);
end;
$function$;

commit;
