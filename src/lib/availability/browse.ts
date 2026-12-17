import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "../supabase/config";

export type OpenSlot = {
  slot_ref: string;
  max_minutes: number;
  venue_name: string;
  area: string;
  court_name: string;
  sport: string;
  price_pkr: number;
  starts_at: string;
  ends_at: string;
};

export type Listing = Pick<OpenSlot, "venue_name" | "area" | "sport" | "court_name" | "price_pkr"> & {
  listing_ref: string;
  starts: Pick<OpenSlot, "slot_ref" | "starts_at" | "max_minutes">[];
};

export function openSlots(day: string, signal?: AbortSignal) {
  return published<OpenSlot>("booking_options", day, signal);
}

export function catalogue(day: string) {
  return published<Listing>("venue_catalogue", day, AbortSignal.timeout(6000));
}

async function published<T>(rpc: string, day: string, signal?: AbortSignal): Promise<T[] | null> {
  const config = supabaseConfig();
  if (!config) return null;
  // Browsing always runs as anon, even when the visitor manages a venue.
  const db = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const options = db.rpc(rpc, { p_date: day });
  if (signal) options.abortSignal(signal);
  const { data, error } = await options;
  return error ? null : data;
}
