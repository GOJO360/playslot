import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { distinctRecent, interpret, localTime, type RecentSearch } from "./search";

const columns = "id,sport,area,previous_area,play_date,start_minute,end_minute,duration_minutes,max_total_pkr,outcome,result_count,model,prompt_version";

export async function recentSearches(db: SupabaseClient): Promise<RecentSearch[] | null> {
  const { data, error } = await db.from("search_history").select(columns)
    .order("created_at", { ascending: false }).limit(50);
  return error ? null : distinctRecent(data);
}

export async function getSearch(db: SupabaseClient, id: string) {
  return db.from("search_history").select(columns).eq("id", id).maybeSingle<RecentSearch>();
}

export async function saveSearch(db: SupabaseClient, row: Omit<RecentSearch, "id">) {
  const { data, error } = await db.from("search_history").insert(row).select(columns).single<RecentSearch>();
  return error ? null : data;
}

export function restoreCriteria(row: RecentSearch) {
  return interpret({
    sport: row.sport, area: row.area, date: row.play_date, ambiguous: "none",
    windows: [{ start: localTime(row.start_minute), end: localTime(row.end_minute) }],
    durationMinutes: row.duration_minutes, maxTotalPkr: row.max_total_pkr,
  });
}
