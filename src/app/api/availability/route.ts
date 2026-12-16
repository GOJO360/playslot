import { openSlots } from "../../../lib/availability/browse";
import { today, validDay } from "../../../lib/availability/time";

export async function GET(request: Request) {
  const day = new URL(request.url).searchParams.get("date") ?? today();
  const headers = { "Cache-Control": "no-store" };
  if (!validDay(day)) {
    return Response.json({ error: "Use a valid YYYY-MM-DD date." }, { status: 400, headers });
  }
  const slots = await openSlots(day);
  if (!slots) {
    return Response.json({ error: "Availability is unavailable." }, { status: 503, headers });
  }
  // Keep the Part 4A HTTP contract. The review UI gets its opaque start
  // references and duration choices directly from the availability service.
  const publicSlots = slots.map(({ venue_name, area, court_name, sport, price_pkr, starts_at, ends_at }) =>
    ({ venue_name, area, court_name, sport, price_pkr, starts_at, ends_at }));
  return Response.json({ date: day, slots: publicSlots }, { headers });
}
