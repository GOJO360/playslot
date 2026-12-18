-- Public, independently sourced Lahore directory. Not bookable inventory.
create table public.venue_directory (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  area text not null,
  address text not null,
  sports text[] not null check (cardinality(sports) > 0),
  latitude double precision,
  longitude double precision,
  source_url text not null check (source_url like 'https://%'),
  coordinate_source_url text check (coordinate_source_url like 'https://%'),
  verified_on date not null,
  check ((latitude is null and longitude is null and coordinate_source_url is null) or
    (latitude is not null and longitude is not null and latitude between -90 and 90
      and longitude between -180 and 180 and coordinate_source_url is not null))
);
alter table public.venue_directory enable row level security;
revoke all on public.venue_directory from anon, authenticated;
grant select on public.venue_directory to anon, authenticated;
create policy "Directory is public read only" on public.venue_directory for select to anon, authenticated using (true);
insert into public.venue_directory
(slug, name, area, address, sports, latitude, longitude, source_url, coordinate_source_url, verified_on) values
('fr-valencia', 'FR Valencia', 'Valencia Town', 'Block A, Valencia Community Centre', ARRAY['Indoor Cricket', 'Futsal', 'Badminton'], 31.4100611, 74.2614069, 'https://futsalrange.com/futsal-details/5/FR-Valencia-Lahore', 'https://futsalrange.com/futsal-details/5/FR-Valencia-Lahore', '2026-12-18'),
('fr-wapda', 'FR Wapda Town', 'Wapda Town', '89 H1, Wapda Town', ARRAY['Indoor Cricket', 'Futsal'], 31.4299837, 74.2696773, 'https://futsalrange.com/futsal-details/1/FR-Wapda-Town-Lahore', 'https://futsalrange.com/futsal-details/1/FR-Wapda-Town-Lahore', '2026-12-18'),
('fr-dha', 'FR DHA Phase 5', 'DHA Phase 5', 'Sector M, DHA Phase 5', ARRAY['Indoor Cricket', 'Futsal'], 31.4571557, 74.4245827, 'https://futsalrange.com/futsal-details/3/FR-DHA-Phase-5-Lahore', 'https://futsalrange.com/futsal-details/3/FR-DHA-Phase-5-Lahore', '2026-12-18'),
('fr-padel', 'FR Padel DHA', 'DHA Phase 5', 'M Block, DHA Phase 5', ARRAY['Padel'], 31.4568235, 74.4244836, 'https://futsalrange.com/futsal-details/4/FR-Padel-DHA-Lahore', 'https://futsalrange.com/futsal-details/4/FR-Padel-DHA-Lahore', '2026-12-18'),
('pavilion', 'The Pavilion', 'Engineers Town', '17-B1 Main Boulevard, Engineers Town', ARRAY['Indoor Cricket', 'Futsal'], null, null, 'https://www.thepavilion.pk/', null, '2026-12-18'),
('pavilion-executive', 'The Pavilion Executive', 'Engineers Town', '2-A3 Main Boulevard, Engineers Town', ARRAY['Indoor Cricket', 'Futsal'], null, null, 'https://www.thepavilion.pk/', null, '2026-12-18'),
('warehouse', 'Warehouse Arena', 'DHA Rahbar', 'Main Defence Road, opposite Valencia Gate 9 and Rainbow Store', ARRAY['Padel', 'Badminton', 'Squash', 'Basketball', 'Table tennis'], 31.3924315087106, 74.251445, 'https://warehousearena.pk/', 'https://www.goturfy.com/venue/warehouse-arena-lahore', '2026-12-18'),
('elite', 'Elite Courts', 'P&D Housing Society', '23-A P&D Cooperative Housing Society, Main Canal Road', ARRAY['Badminton', 'Table tennis'], null, null, 'https://www.elitecourts.com.pk/sports', null, '2026-12-18'),
('padel-republic', 'Padel Republic', 'DHA Phase 5', 'DHA Phase 5, near Ring Road', ARRAY['Padel'], 31.4603111, 74.4281523, 'https://www.padelrepublic.pk/', 'https://www.padelrepublic.pk/', '2026-12-18'),
('casa', 'Casa de Padel', 'DHA Phase 5', 'Ring Road, next to Chai Hujra', ARRAY['Padel'], null, null, 'https://www.casadepadel.pk/contact', null, '2026-12-18'),
('landmark', 'Landmark Sports Arena', 'Bahria Town', 'Bahria Town, Lahore', ARRAY['Badminton'], null, null, 'https://poncho.pk/landmark-arena', null, '2026-12-18'),
('straight-drive', 'Straight Drive Indoor Sports', 'Harbanspura', 'Ring Road service lane near Quaid-e-Azam Road', ARRAY['Indoor Cricket'], 31.603121824629, 74.4355535836429, 'https://www.goturfy.com/venue/straight-drive-indoor-sports-lahore', 'https://www.goturfy.com/venue/straight-drive-indoor-sports-lahore', '2026-12-18'),
('one-shot', 'One Shot Club', 'Sabzazar', 'Plot 37, Block C, Sabzazar Housing Scheme', ARRAY['Indoor Cricket'], 31.5256002881953, 74.2681836, 'https://www.goturfy.com/venue/one-shot-club-indoor-cricket-lahore', 'https://www.goturfy.com/venue/one-shot-club-indoor-cricket-lahore', '2026-12-18'),
('indoor-smash', 'Indoor Smash', 'Sabzazar', 'Plot 74, C Block, Sabzazar Housing Scheme', ARRAY['Indoor Cricket'], 31.5290254602208, 74.2656226460298, 'https://www.goturfy.com/venue/indoor-smash-lahore', 'https://www.goturfy.com/venue/indoor-smash-lahore', '2026-12-18'),
('shalimar', 'Shalimar Indoor Cricket Club', 'Shalimar', 'Shalimar Link Road, near Japan Store, Shalimar Chowk', ARRAY['Indoor Cricket'], 31.5801280199242, 74.3811951134925, 'https://www.goturfy.com/venue/shalimar-indoor-cricket-club-lahore', 'https://www.goturfy.com/venue/shalimar-indoor-cricket-club-lahore', '2026-12-18'),
('pak-indoor', 'PAK Indoor Cricket Arena', 'Karim Park', 'Lodhi Palace, Bund Road', ARRAY['Indoor Cricket'], 31.6148036951347, 74.2953030807952, 'https://www.goturfy.com/venue/pak-indoor-cricket-arena-lahore', 'https://www.goturfy.com/venue/pak-indoor-cricket-arena-lahore', '2026-12-18'),
('sky-line', 'Sky Line Sports Arena', 'Chah Miran', 'Chah Miran, near H8VP+3XR', ARRAY['Indoor Cricket'], 31.6147539716091, 74.3337552248803, 'https://www.goturfy.com/venue/sky-line-sports-lahore', 'https://www.goturfy.com/venue/sky-line-sports-lahore', '2026-12-18'),
('cric-kick', 'Cric & Kick Indoor Arena', 'UET Housing Society', 'Block B, UET Housing Society, near Wapda Town', ARRAY['Indoor Cricket'], 31.4351651081527, 74.2680090543097, 'https://www.goturfy.com/venue/cric-kick-indoor-arena-lahore', 'https://www.goturfy.com/venue/cric-kick-indoor-arena-lahore', '2026-12-18'),
('js-arena', 'JS Arena & Padel Court', 'Natha Singh Wala', 'Natha Singh Wala, near DHA Phase 5', ARRAY['Padel', 'Indoor Cricket'], 31.5131912487324, 74.4422596694968, 'https://www.goturfy.com/venue/js-arena-padel-court-lahore', 'https://www.goturfy.com/venue/js-arena-padel-court-lahore', '2026-12-18'),
('maximus', 'Maximus Sports Arena', 'Raiwind Road', 'Main Raiwind Road, Bubatiana Chowk, opposite Ali Fatima Hospital', ARRAY['Indoor Cricket', 'Futsal'], 31.3988544629336, 74.2307208153433, 'https://www.goturfy.com/venue/maximus-sports-arena-lahore', 'https://www.goturfy.com/venue/maximus-sports-arena-lahore', '2026-12-18'),
('pavilion-x', 'Pavilion X Sports Arena', 'Canal Road', 'Samsani Road near SUPARCO, Canal Road', ARRAY['Indoor Cricket', 'Futsal'], 31.5212230840773, 74.2475740374768, 'https://www.goturfy.com/venue/pavilion-x-sports-arena-lahore', 'https://www.goturfy.com/venue/pavilion-x-sports-arena-lahore', '2026-12-18');
