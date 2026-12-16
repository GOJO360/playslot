import { redirect } from "next/navigation";
import { serverClient } from "../supabase/server";

export async function requireAccount(destination: "account" | "manager", returnTo?: string) {
  const next = destination === "manager" ? "manager" : returnTo;
  const login = next ? "/login?next=" + encodeURIComponent(next) : "/login";
  const supabase = await serverClient();
  if (!supabase) redirect(login);

  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect(login);

  // Membership is the only grant. Ignore roles submitted in forms or user metadata.
  const { data: venues, error: membershipError } = await supabase
    .from("venues")
    .select("id, name, area, venue_memberships!inner(user_id)")
    .eq("venue_memberships.user_id", user.id)
    .order("name");

  if (membershipError) throw new Error("Could not check venue assignments.");
  if (destination === "manager" && venues.length === 0) {
    redirect("/account?access=denied");
  }
  return { user, supabase, venues };
}
