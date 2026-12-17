begin;

-- Only completed searches. No prompt, conversation, individual schedules or slot snapshots.
create table public.search_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  sport text not null check (char_length(sport) between 1 and 40),
  area text not null check (char_length(area) between 1 and 120),
  previous_area text check (char_length(previous_area) between 1 and 120 and previous_area <> area),
  play_date date not null check (isfinite(play_date)),
  -- Minutes after midnight in Asia/Karachi, as in publish_slots.
  start_minute smallint not null check (start_minute >= 0),
  end_minute smallint not null check (end_minute <= 1440),
  duration_minutes smallint not null check (duration_minutes in (30, 60, 90)),
  max_total_pkr bigint check (max_total_pkr between 1 and 9007199254740991),
  outcome text not null check (outcome in ('matches', 'no_match')),
  result_count integer not null check (result_count >= 0),
  model text not null check (model in ('gemini-3.5-flash-lite', 'gemini-3.6-flash')),
  prompt_version smallint not null check (prompt_version > 0),
  check (end_minute - start_minute >= duration_minutes),
  check ((outcome = 'matches') = (result_count > 0))
);
create index search_history_recent on public.search_history (user_id, created_at desc);

alter table public.search_history enable row level security;
revoke all on public.search_history from public, anon, authenticated;
grant select, insert (sport, area, previous_area, play_date, start_minute, end_minute,
  duration_minutes, max_total_pkr, outcome, result_count, model, prompt_version)
  on public.search_history to authenticated;

create policy own_recent_searches on public.search_history for select to authenticated
  using (user_id = (select auth.uid()));
create policy save_own_search on public.search_history for insert to authenticated
  with check (user_id = (select auth.uid()));
commit;
