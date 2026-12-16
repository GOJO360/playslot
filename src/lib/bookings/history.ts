import type { SupabaseClient } from "@supabase/supabase-js";

export type Booking = {
  id: string;
  venue_name: string;
  area: string;
  court_name: string;
  sport: string;
  starts_at: string;
  minutes: number;
  quote_pkr: number;
  status: "pending" | "confirmed" | "declined" | "cancelled" | "expired" | "completed";
  created_at: string;
  can_cancel: boolean;
};

export type BookingParams = { notice?: string; ref?: string; page?: string };

export async function bookingList(db: SupabaseClient, params: BookingParams, venue?: string) {
  const page = /^[1-9]\d{0,5}$/.test(params.page ?? "") ? Number(params.page) : 1;
  const start = (page - 1) * 12;
  const { data, error } = await db.rpc("booking_history", { p_venue: venue ?? null })
    .range(start, start + 12);
  if (error) throw new Error("Could not load bookings.");
  return { items: data.slice(0, 12) as Booking[], page, hasNext: data.length > 12 };
}
