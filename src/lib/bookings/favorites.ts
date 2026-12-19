"use server";

import { revalidatePath } from "next/cache";
import { serverClient } from "../supabase/server";
import { uuid } from "./links";

export async function toggleFavoriteAction(
  venueId: string,
): Promise<{ ok: boolean; saved?: boolean; auth?: boolean }> {
  if (!uuid(venueId)) return { ok: false };
  const supabase = await serverClient();
  if (!supabase) return { ok: false };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, auth: true };
  const { data, error } = await supabase.rpc("toggle_favorite_venue", { p_venue: venueId });
  if (error) return { ok: false };
  revalidatePath("/account");
  revalidatePath("/venues");
  return { ok: true, saved: Boolean(data) };
}
