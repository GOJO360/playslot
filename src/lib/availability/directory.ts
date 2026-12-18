import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "../supabase/config";
import type { DirectoryVenue } from "./proximity";

export async function directory(): Promise<DirectoryVenue[] | null> {
  const config = supabaseConfig();
  if (!config) return null;
  const db = createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await db.from("venue_directory")
    .select("slug,name,area,address,sports,latitude,longitude,source_url,coordinate_source_url,verified_on")
    .order("name").abortSignal(AbortSignal.timeout(6000));
  return error ? null : data;
}
