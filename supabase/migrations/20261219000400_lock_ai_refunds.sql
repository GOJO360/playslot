begin;

-- Airtight AI quota refund lockdown:
-- Revoke ALL client execution rights on refund_ai_search so no authenticated JWT
-- can ever manipulate its own daily quota via PostgREST.
drop function if exists public.refund_ai_search();

-- Optional server-only refund RPC for trusted server/service_role execution ONLY.
-- Requires explicit user_id + usage_day and remains strictly unreachable from anon/authenticated.
create or replace function public.refund_ai_search_for_user(p_user uuid, p_day date)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  row_data public.ai_usage%rowtype;
begin
  if p_user is null or p_day is null then return false; end if;

  select * into row_data
    from public.ai_usage
    where user_id = p_user and usage_day = p_day
    for update;

  if not found or row_data.request_count <= 0 then
    return false;
  end if;

  if row_data.request_count = 1 then
    delete from public.ai_usage where user_id = p_user and usage_day = p_day;
  else
    update public.ai_usage
      set request_count = request_count - 1
      where user_id = p_user and usage_day = p_day;
  end if;

  return true;
end;
$$;

revoke all on function public.refund_ai_search_for_user(uuid, date) from public, anon, authenticated;
grant execute on function public.refund_ai_search_for_user(uuid, date) to service_role;

commit;
