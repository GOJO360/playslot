begin;

-- One counter per account and Karachi day. Never persist search text.
create table public.ai_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_day date not null,
  request_count integer not null check (request_count between 1 and 20),
  primary key (user_id, usage_day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from public, anon, authenticated;

create function public.consume_ai_search()
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  -- The conflict update checks the latest count under the row lock.
  insert into public.ai_usage as usage (user_id, usage_day, request_count)
  values (caller, (statement_timestamp() at time zone 'Asia/Karachi')::date, 1)
  on conflict (user_id, usage_day) do update
    set request_count = usage.request_count + 1
    where usage.request_count < 20;
  return found;
end;
$$;

revoke all on function public.consume_ai_search() from public, anon, authenticated;
grant execute on function public.consume_ai_search() to authenticated;
commit;
