begin;

-- Database-level AAL2 (TOTP MFA) helper for privileged admin verification.
-- Callers can test session assurance directly inside PostgreSQL RPCs/policies.
create or replace function public.is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2';
$$;

revoke all on function public.is_aal2() from public, anon;
grant execute on function public.is_aal2() to authenticated;

commit;
