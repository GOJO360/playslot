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

// Filter before limiting. The RPC's can_cancel marks future pending/confirmed
// rows using the same database clock and status rules as My Bookings.
export async function upcoming(db: SupabaseClient, status: "pending" | "confirmed") {
  const { data, error, count } = await db.rpc("booking_history", { p_venue: null }, { count: "exact" })
    .eq("status", status).eq("can_cancel", true).order("starts_at").order("id").limit(3);
  if (error || count === null) return null;
  return { items: data as Booking[], count };
}

export async function findDuplicatePending(
  db: SupabaseClient,
  venueName: string,
  courtName: string,
  startsAt: string,
  minutes: number,
): Promise<Booking | null> {
  const { data, error } = await db
    .rpc("booking_history", { p_venue: null })
    .eq("status", "pending")
    .eq("can_cancel", true)
    .limit(50);
  if (error || !Array.isArray(data)) return null;
  const targetMs = new Date(startsAt).getTime();
  return (
    (data as Booking[]).find(
      (b) =>
        b.venue_name === venueName &&
        b.court_name === courtName &&
        b.minutes === minutes &&
        new Date(b.starts_at).getTime() === targetMs,
    ) ?? null
  );
}
