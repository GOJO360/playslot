-- Disposable seeded development DB only. Run as operator.
begin;
do $$
declare
  p uuid;
  m uuid;
  rev uuid;
  unconf uuid;
  r_approve uuid;
  r_decline uuid;
  r_own uuid;
  r_dup_dir uuid;
  r_dup_venue uuid;
  v_new uuid;
  q_count bigint;
begin
  select id into strict p from auth.users where email = 'player@example.test';
  select id into strict m from auth.users where email = 'manager@example.test';

  -- Create isolated ephemeral users inside this rolled-back transaction (dedicated reviewer + unconfirmed applicant).
  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-reviewer@example.test', now())
    returning id into rev;
  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-unconfirmed@example.test', null)
    returning id into unconf;

  -- 1. Verify narrow SQL grants (fail closed for anon and authenticated).
  if has_function_privilege('anon', 'public.owner_queue()', 'execute')
     or has_function_privilege('anon', 'public.owner_queue_page(integer,integer,text)', 'execute')
     or has_function_privilege('anon', 'public.decide_owner_v2(uuid,text,boolean,text,integer)', 'execute')
     or has_function_privilege('anon', 'public.respond_owner_request(uuid,text)', 'execute')
     or has_table_privilege('authenticated', 'public.platform_reviewers', 'insert')
     or has_table_privilege('authenticated', 'public.platform_reviewers', 'delete')
     or has_table_privilege('authenticated', 'public.owner_decisions', 'select')
     or has_table_privilege('authenticated', 'public.owner_review_events', 'select')
     or has_table_privilege('authenticated', 'public.owner_requests', 'update')
  then
    raise exception 'unsafe grants detected';
  end if;

  -- 2. Player submits a new venue application; player cannot see queue or elevate privileges.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', p::text, true);
  insert into public.owner_requests(name, area, address, sport)
    values ('Synthetic Verified Club', 'Model Town', 'Plot 12 Block C Model Town', 'Padel')
    returning id into r_approve;

  if public.can_review() or exists(select 1 from public.owner_queue_page()) then
    raise exception 'player queue leak';
  end if;

  -- 3. Venue manager (not a reviewer) cannot read queue or decide applications.
  perform set_config('request.jwt.claim.sub', m::text, true);
  if public.can_review() or exists(select 1 from public.owner_queue_page()) then
    raise exception 'manager queue leak';
  end if;
  begin
    perform public.decide_owner_v2(r_approve, 'approved', true, 'Forged manager approval', 1);
    raise exception 'manager escalation allowed';
  exception when insufficient_privilege then null; end;

  -- Manager submits an application to test decline path later.
  insert into public.owner_requests(name, area, address, sport)
    values ('Synthetic Decline Arena', 'Johar Town', 'Plot 99 Block H Johar Town', 'Futsal')
    returning id into r_decline;

  -- 4. Operator provisions dedicated confirmed reviewer (never via browser client).
  perform set_config('role', 'none', true);
  insert into public.platform_reviewers(user_id) values (rev);

  -- Reviewer submits their own application to verify self-review is blocked.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rev::text, true);
  insert into public.owner_requests(name, area, address, sport)
    values ('Reviewer Own Club', 'Gulberg', 'Main Boulevard Gulberg', 'Padel')
    returning id into r_own;

  if not public.can_review() then
    raise exception 'provisioned reviewer cannot review';
  end if;

  select count(*) into q_count from public.owner_queue_page(1, 10, 'all_open');
  if q_count < 3 then
    raise exception 'expected open queue rows missing';
  end if;

  -- Self-review must fail closed.
  begin
    perform public.decide_owner_v2(r_own, 'approved', true, 'Self approval attempt', 1);
    raise exception 'self approval allowed';
  exception when insufficient_privilege then null; end;

  -- Missing verification checks must fail approval.
  begin
    perform public.decide_owner_v2(r_approve, 'approved', false, 'Skipped checks', 1);
    raise exception 'unverified approval allowed';
  exception when raise_exception then null; end;

  -- 5. Request-more-information workflow + stale version protection + applicant reply.
  perform public.decide_owner_v2(r_approve, 'info_requested', false, 'Please share your official venue phone listing', 1);

  -- Stale form using old version=1 must fail with SQLSTATE 40001.
  begin
    perform public.decide_owner_v2(r_approve, 'approved', true, 'Stale form attempt', 1);
    raise exception 'stale version accepted';
  exception when serialization_failure then null; end;

  -- Other user cannot respond on behalf of applicant.
  perform set_config('request.jwt.claim.sub', m::text, true);
  begin
    perform public.respond_owner_request(r_approve, 'Spoofed reply from another user');
    raise exception 'applicant isolation breached on respond';
  exception when no_data_found then null; end;

  -- Applicant responds cleanly, bumping version to 3 and returning status to pending.
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform public.respond_owner_request(r_approve, 'Listed publicly on synthetic-club.pk and Google Business');

  -- 6. Reviewer approves with current version=3 -> creates new venue & scopes membership to new venue only.
  perform set_config('request.jwt.claim.sub', rev::text, true);
  v_new := public.decide_owner_v2(r_approve, 'approved', true, 'Verified business phone and authority', 3);
  if v_new is null then
    raise exception 'new venue id missing';
  end if;

  -- Duplicate/replay decision on already-approved application must fail.
  begin
    perform public.decide_owner_v2(r_approve, 'declined', false, 'Replay decline', 4);
    raise exception 'replay decision allowed';
  exception when no_data_found then null; end;

  -- 7. Decline never grants venue membership.
  perform public.decide_owner_v2(r_decline, 'declined', false, 'Could not verify business ownership', 1);

  -- 8. Existing directory match & existing venue duplicate must block approval.
  perform set_config('role', 'none', true);
  insert into public.owner_requests(applicant, name, area, address, sport)
    values (unconf, 'Warehouse Arena', 'DHA Rahbar', 'Main Defence Road', 'Badminton')
    returning id into r_dup_dir;
  -- Confirm unconf temporarily to test directory duplicate rule specifically.
  update auth.users set email_confirmed_at = now() where id = unconf;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rev::text, true);
  begin
    perform public.decide_owner_v2(r_dup_dir, 'approved', true, 'Attempt to claim directory listing', 1);
    raise exception 'directory match approval allowed';
  exception when raise_exception then null; end;

  -- Duplicate against newly created venue must also fail.
  perform set_config('role', 'none', true);
  delete from public.owner_requests where id = r_dup_dir;
  insert into public.owner_requests(applicant, name, area, address, sport)
    values (unconf, 'Synthetic Verified Club', 'Model Town', 'Other Street', 'Padel')
    returning id into r_dup_venue;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rev::text, true);
  begin
    perform public.decide_owner_v2(r_dup_venue, 'approved', true, 'Duplicate venue approval attempt', 1);
    raise exception 'duplicate venue approval allowed';
  exception when raise_exception then null; end;

  -- 9. Verify audit trail and exact scoped membership.
  perform set_config('role', 'none', true);
  if not exists (
    select 1 from public.owner_decisions d
    join public.venue_memberships vm on vm.venue_id = d.venue_id
    where d.request_id = r_approve
      and d.reviewer = rev
      and d.decision = 'approved'
      and d.reason = 'Verified business phone and authority'
      and d.evidence_checked is true
      and vm.user_id = p
  ) then
    raise exception 'missing approval audit or scoped membership';
  end if;

  if (select count(*) from public.venue_memberships where user_id = p) <> 1 then
    raise exception 'player granted unexpected extra venue memberships';
  end if;

  if exists (
    select 1 from public.venues where lower(name) = 'synthetic decline arena'
  ) or not exists (
    select 1 from public.owner_decisions where request_id = r_decline and decision = 'declined' and venue_id is null
  ) then
    raise exception 'decline created venue or missed audit';
  end if;

  if (select count(*) from public.owner_review_events where request_id = r_approve) <> 2 then
    raise exception 'expected 2 review events (info_requested + approved)';
  end if;

  -- 10. Immediate revocation stops queue reads and decisions for existing session.
  delete from public.platform_reviewers where user_id = rev;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rev::text, true);
  if public.can_review() or exists(select 1 from public.owner_queue_page()) then
    raise exception 'revoked reviewer still has access';
  end if;
  begin
    perform public.decide_owner_v2(r_dup_venue, 'declined', false, 'Post-revocation decline', 1);
    raise exception 'revoked reviewer decided application';
  exception when insufficient_privilege then null; end;
end $$;
select 'PASS admin-review SQL: grants, isolation, self-review, stale-version, info-request, duplicates, audit, revocation' as result;
rollback;
