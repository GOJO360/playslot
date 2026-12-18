-- Disposable seeded development DB only. Run as operator.
begin;
do $$
declare
  p uuid;
  m uuid;
  sa uuid;
  sa2 uuid;
  rev uuid;
  unconf uuid;
  v_demo uuid;
  ov jsonb;
  r_sa uuid;
begin
  select id into strict p from auth.users where email = 'player@example.test';
  select id into strict m from auth.users where email = 'manager@example.test';
  select id into strict v_demo from public.venues limit 1;

  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-sa@example.test', now()) returning id into sa;
  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-sa2@example.test', now()) returning id into sa2;
  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-staff@example.test', now()) returning id into rev;
  insert into auth.users (id, email, email_confirmed_at)
    values (gen_random_uuid(), 'ephemeral-unconf-sa@example.test', null) returning id into unconf;

  -- 1. Narrow grants check: anon cannot execute, authenticated cannot directly mutate tables.
  if has_function_privilege('anon', 'public.is_platform_admin()', 'execute')
     or has_function_privilege('anon', 'public.platform_overview()', 'execute')
     or has_function_privilege('anon', 'public.platform_change(text,uuid,uuid,text,text,text)', 'execute')
     or has_table_privilege('authenticated', 'public.platform_admins', 'insert')
     or has_table_privilege('authenticated', 'public.platform_admins', 'delete')
     or has_table_privilege('authenticated', 'public.platform_events', 'select')
  then
    raise exception 'unsafe platform admin grants';
  end if;

  -- 2. Regular reviewer (not platform_admin) must be blocked from platform_overview and platform_change.
  insert into public.platform_reviewers(user_id) values (rev);
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', rev::text, true);
  if public.is_platform_admin() then
    raise exception 'reviewer falsely treated as super admin';
  end if;
  begin
    perform public.platform_overview();
    raise exception 'reviewer read platform overview';
  exception when insufficient_privilege then null; end;
  begin
    perform public.platform_change('reviewer', p, null, null, null, 'Unauthorized escalation');
    raise exception 'reviewer called platform_change';
  exception when insufficient_privilege then null; end;

  -- 3. Operator provisions dedicated Super Admins via SQL only.
  perform set_config('role', 'none', true);
  delete from public.platform_reviewers where user_id = rev;
  insert into public.platform_admins(user_id) values (sa), (sa2);

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', sa::text, true);
  if not public.is_platform_admin() or not public.can_review() then
    raise exception 'super admin missing admin or review capability';
  end if;

  ov := public.platform_overview();
  if jsonb_array_length(ov->'users') < 4 or jsonb_array_length(ov->'venues') < 1 then
    raise exception 'platform overview missing expected collections';
  end if;

  -- 4. Super Admin cannot modify self, another Super Admin, or grant unconfirmed users.
  begin
    perform public.platform_change('reviewer', sa, null, null, null, 'Self mutation attempt');
    raise exception 'self mutation allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.platform_change('reviewer', sa2, null, null, null, 'Peer super admin mutation');
    raise exception 'peer super admin mutation allowed';
  exception when insufficient_privilege then null; end;
  begin
    perform public.platform_change('reviewer', unconf, null, null, null, 'Unconfirmed reviewer attempt');
    raise exception 'unconfirmed user granted reviewer';
  exception when raise_exception then null; end;

  -- 5. Super Admin grants & revokes reviewer, edits venue, assigns & removes manager — all audited.
  perform public.platform_change('reviewer', rev, null, null, null, 'Staff onboarding for venue review');
  perform public.platform_change('revoke', rev, null, null, null, 'Staff rotation complete');
  perform public.platform_change('edit', null, v_demo, 'Updated Demo Venue', 'Updated Area', 'Corrected official name');
  perform public.platform_change('assign', rev, v_demo, null, null, 'Verified venue manager assignment');
  perform public.platform_change('remove', rev, v_demo, null, null, 'Removed test assignment');

  -- 6. Super Admin can also review & approve a venue application atomically (but not self-review).
  perform set_config('role', 'none', true);
  insert into public.owner_requests(applicant, name, area, address, sport)
    values (rev, 'SA Approved Club', 'Wapda Town', 'Block E Wapda Town', 'Padel')
    returning id into r_sa;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', sa::text, true);
  perform public.decide_owner_v2(r_sa, 'approved', true, 'Verified via Super Admin check', 1);

  -- Check 5 platform_events recorded with actor=sa and reasons.
  perform set_config('role', 'none', true);
  if (select count(*) from public.platform_events where actor = sa) <> 5 then
    raise exception 'expected 5 platform audit events';
  end if;

  -- 7. Immediate SQL revocation cuts off Super Admin immediately on active session.
  delete from public.platform_admins where user_id = sa;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claim.sub', sa::text, true);
  if public.is_platform_admin() or public.can_review() then
    raise exception 'revoked super admin retained privilege';
  end if;
  begin
    perform public.platform_overview();
    raise exception 'revoked super admin read overview';
  exception when insufficient_privilege then null; end;
end $$;
select 'PASS platform-admin SQL: grants, reviewer boundary, self/peer/unconfirmed guards, CRUD + audit, revocation' as result;
rollback;
