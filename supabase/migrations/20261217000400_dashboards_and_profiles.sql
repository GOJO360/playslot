begin;

alter table public.profiles
  add column ask_language text not null default 'en' check (ask_language in ('en', 'ur-Latn')),
  -- Preserve any legacy names. Check new writes without rewriting existing profiles.
  add constraint profile_display_name_valid check (display_name is null or (
    display_name = btrim(display_name) and char_length(display_name) between 1 and 50
    and display_name !~ '[[:cntrl:]]' and display_name ~ '[^[:space:]]'
  )) not valid;

grant update (display_name, ask_language) on public.profiles to authenticated;
create policy edit_own_profile on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Count all assigned courts before PostgREST pagination. Pending requests span
-- dates, just like Requests. The calendar counts published half-hours for today.
create function public.venue_dashboard()
returns table (
  venue_id uuid, play_date date, pending bigint, open_blocks bigint,
  reserved bigint, blocked bigint
)
language sql stable security invoker set search_path = ''
as $$
  select m.venue_id, d.play_date,
    (select count(*) from public.booking_history(m.venue_id) h where h.status = 'pending'),
    count(s.starts_at) filter (where not s.blocked and s.booking_id is null),
    count(s.booking_id),
    count(*) filter (where s.blocked)
  from public.venue_memberships m
  cross join (select (now() at time zone 'Asia/Karachi')::date as play_date) d
  left join public.courts c on c.venue_id = m.venue_id
  left join public.court_slots s on s.court_id = c.id and s.play_date = d.play_date
  where m.user_id = (select auth.uid())
  group by m.venue_id, d.play_date;
$$;
revoke all on function public.venue_dashboard() from public, anon, authenticated;
grant execute on function public.venue_dashboard() to authenticated;
commit;
