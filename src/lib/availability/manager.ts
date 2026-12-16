import { redirect } from "next/navigation";
import { requireAccount } from "../auth/access";

export async function assignedVenue(id: string) {
  const { supabase, venues } = await requireAccount("manager");
  const venue = venues.find((item) => item.id === id);
  if (!venue) redirect("/manager?denied=1");
  return { supabase, venue };
}

export type Court = { id: string; name: string; sport: string; price_pkr: number };
export type Block = { starts_at: string; ends_at: string; blocked: boolean; booking_id: string | null };

export function calendarUrl(venue: string, date: string, court?: string, notice?: string) {
  const params = new URLSearchParams({ venue, date });
  if (court) params.set("court", court);
  if (notice) params.set("notice", notice);
  return "/manager/calendar?" + params;
}
