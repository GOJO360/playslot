"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "../auth/access";
import { assignedVenue } from "../availability/manager";
import { validDay } from "../availability/time";
import { durations, queueUrl, requestUrl, uuid } from "./links";

function refreshBookings() {
  for (const path of ["/account", "/manager", "/find", "/bookings", "/manager/requests", "/manager/calendar"]) {
    revalidatePath(path);
  }
}

function failure(error: { message: string }) {
  const known = ["expired", "price_changed", "conflict", "forbidden", "key_reused", "already_decided"];
  return known.includes(error.message) ? error.message : "failed";
}

export async function submitRequest(form: FormData) {
  const date = form.get("date");
  const slot = form.get("slot");
  const minutes = Number(form.get("minutes"));
  const key = form.get("key");
  const total = Number(form.get("total"));
  if (!validDay(date) || !uuid(slot) || !uuid(key) || !durations.includes(minutes)
      || !Number.isSafeInteger(total) || total < 1) redirect("/find?notice=invalid");

  const url = requestUrl(date, slot, minutes);
  const { supabase } = await requireAccount("account", url);
  // The RPC recomputes the quote and checks every block with the user's JWT.
  // Let it replay an existing key before considering any intervening changes.
  const { data, error } = await supabase.rpc("request_booking", {
    p_slot: slot, p_minutes: minutes, p_quote: total, p_key: key,
  });
  if (error) redirect(url + "&notice=" + failure(error) + "&key=" + key);
  refreshBookings();
  redirect("/bookings?notice=received&ref=" + data);
}

export async function cancelBooking(form: FormData) {
  const { supabase } = await requireAccount("account", "/bookings");
  const id = form.get("booking");
  if (!uuid(id)) redirect("/bookings?notice=invalid");
  const { error } = await supabase.rpc("cancel_booking", { p_booking: id });
  refreshBookings();
  redirect("/bookings?notice=" + (error ? failure(error) : "cancelled"));
}

export async function decideBooking(form: FormData) {
  const venue = form.get("venue");
  const id = form.get("booking");
  const action = form.get("decision");
  if (!uuid(venue) || !uuid(id) || (action !== "approve" && action !== "decline")) {
    redirect("/manager?invalid=1");
  }
  const { supabase } = await assignedVenue(venue);
  const { error } = await supabase.rpc("review_booking", {
    p_venue: venue, p_booking: id, p_action: action,
  });
  refreshBookings();
  const notice = error ? failure(error) : action === "approve" ? "confirmed" : "declined";
  redirect(queueUrl(venue) + "&notice=" + notice + "&ref=" + id);
}
