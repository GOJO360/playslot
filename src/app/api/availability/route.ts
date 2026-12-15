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
  return Response.json({ date: day, slots }, { headers });
}
