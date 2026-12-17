"use server";

import { revalidatePath } from "next/cache";
import { requireAccount } from "./access";

export type ProfileResult = { error?: string; saved?: boolean };

export async function updateProfile(_: ProfileResult, form: FormData): Promise<ProfileResult> {
  const { supabase, user } = await requireAccount("account");
  const name = form.get("display_name");
  const language = form.get("ask_language");
  if (typeof name !== "string" || name.length > 50 || /\p{C}/u.test(name) ||
      form.getAll("display_name").length !== 1) {
    return { error: "Use up to 50 characters without hidden characters or line breaks." };
  }
  if ((language !== "en" && language !== "ur-Latn") || form.getAll("ask_language").length !== 1) {
    return { error: "Choose English or Roman Urdu." };
  }

  const { data, error } = await supabase.from("profiles")
    .update({ display_name: name.trim() || null, ask_language: language })
    .eq("id", user.id).select("id").single();
  if (error || !data) return { error: "Couldn’t save your profile. Please try again." };
  revalidatePath("/account");
  revalidatePath("/ask");
  return { saved: true };
}
