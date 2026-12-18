export type Point = { latitude: number; longitude: number };
export type DirectoryVenue = {
  slug: string; name: string; area: string; address: string; sports: string[];
  latitude: number | null; longitude: number | null; source_url: string;
  coordinate_source_url: string | null; verified_on: string;
};
export const sports = ["Badminton", "Indoor Cricket", "Futsal", "Padel", "Basketball", "Squash", "Table tennis", "Pickleball"];
export const distinct = (values: string[]) => Array.from(new Set(values)).sort();
const normalize = (value: string) => value.trim().toLowerCase();
export const sportKey = (value: string) => {
  const sport = normalize(value);
  if (sport === "cricket" || sport === "indoor cricket") return "indoor cricket";
  if (sport === "football" || sport === "futsal") return "futsal";
  return sport;
};
export const sameSport = (a: string, b: string) => sportKey(a) === sportKey(b);
export const anyArea = (area: string) => !area || normalize(area) === "any lahore area";
export function distanceKm(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
}
export function rankDirectory(venues: DirectoryVenue[], sport: string, area: string, origin: Point | null) {
  return venues.filter(v => (!sport || v.sports.some(s => sameSport(s, sport))) &&
    (anyArea(area) || normalize(v.area) === normalize(area)))
    .map(v => ({ ...v, distance: origin && v.latitude !== null && v.longitude !== null
      ? distanceKm(origin, { latitude: v.latitude, longitude: v.longitude }) : null }))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug));
}
export function directions(venue: DirectoryVenue) {
  const destination = venue.latitude !== null && venue.longitude !== null
    ? venue.latitude + "," + venue.longitude : venue.name + ", " + venue.address + ", Lahore, Pakistan";
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination);
}
export function browseUrl(path: "/find" | "/venues", filters: { date: string; sport?: string; area?: string; venue?: string }) {
  const params = new URLSearchParams({ date: filters.date });
  for (const key of ["sport", "area", "venue"] as const) if (filters[key]) params.set(key, filters[key]!);
  return path + "?" + params;
}
