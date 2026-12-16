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

export async function openSlots(day: string, signal?: AbortSignal): Promise<OpenSlot[] | null> {
  const config = supabaseConfig();
  if (!config) return null;
  // Browsing always runs as anon, even when the visitor manages a venue.
  const db = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const options = db.rpc("booking_options", { p_date: day });
  if (signal) options.abortSignal(signal);
  const { data, error } = await options;
  return error ? null : data;
}
