begin;

-- Separate public links from the private identifiers used by venue managers.
alter table public.venues add column listing_ref uuid not null default gen_random_uuid() unique;

-- Only courts with upcoming open inventory appear in the filters. Use the same
-- contiguous durations and opaque start references as the booking review.
create function public.venue_catalogue(p_date date)
returns table (
  listing_ref uuid, venue_name text, area text, court_name text, sport text,
  price_pkr integer, starts jsonb
)
language sql stable security definer set search_path = ''
as $$
  with available as (
    select s.court_id, jsonb_agg(jsonb_build_object(
      'slot_ref', o.slot_ref, 'starts_at', o.starts_at, 'max_minutes', o.max_minutes
    ) order by o.starts_at) as starts
    from public.booking_options(p_date) o
    join public.court_slots s on s.slot_ref = o.slot_ref
    group by s.court_id
  )
  select v.listing_ref, v.name, v.area, c.name, c.sport, c.price_pkr,
         coalesce(a.starts, '[]'::jsonb)
  from public.venues v join public.courts c on c.venue_id = v.id
  left join available a on a.court_id = c.id
  where a.court_id is not null or exists (
    select 1 from public.court_slots future
    where future.court_id = c.id and future.starts_at > now()
      and not future.blocked and future.booking_id is null
  )
  order by v.name, v.listing_ref, c.name;
$$;
revoke all on function public.venue_catalogue(date) from public;
grant execute on function public.venue_catalogue(date) to anon, authenticated;

-- Retain historical model values on old searches.
alter table public.search_history
  drop constraint search_history_model_check,
  add constraint search_history_model_check check (
    model in ('gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gpt-5.4-nano')
  );
commit;
