import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "../supabase/config";
import type { DirectoryVenue } from "./proximity";

async function fetchDirectoryRaw(url: string, key: string): Promise<DirectoryVenue[]> {
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await db
    .from("venue_directory")
    .select("slug,name,area,address,sports,latitude,longitude")
    .order("name")
    .abortSignal(AbortSignal.timeout(6000));
  if (error || !data) throw new Error(error?.message || "Directory fetch failed");
  return data;
}

// Public read-only 21-venue Lahore directory. Safe to cache for 1 hour (never caches live availability or private user data).
const cachedDirectory = unstable_cache(
  fetchDirectoryRaw,
  ["lahore-venue-directory-v1"],
  { revalidate: 3600 },
);

export async function directory(): Promise<DirectoryVenue[] | null> {
  const config = supabaseConfig();
  if (!config) return null;
  try {
    return await cachedDirectory(config.url, config.key);
  } catch {
    return null;
  }
}
