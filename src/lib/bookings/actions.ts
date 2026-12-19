"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccount } from "../auth/access";
import { openSlots } from "../availability/browse";
import { assignedVenue } from "../availability/manager";
import { validDay } from "../availability/time";
import { findDuplicatePending } from "./history";
import { durations, queueUrl, requestUrl, uuid } from "./links";

function refreshBookings() {
  for (const path of ["/account", "/manager", "/find", "/bookings", "/manager/requests", "/manager/calendar"]) {
    revalidatePath(path);
  }
}

function failure(error: { message: string }) {
  const known = ["expired", "price_changed", "conflict", "forbidden", "key_reused", "already_decided", "instant_booking_disabled", "overlap_existing"];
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

  // Prevent the same player from creating duplicate active pending requests
  // for the identical court, start time, and duration (while still allowing
  // different players to request the same open slot until one is approved).
  const slots = await openSlots(date);
  const selected = slots?.find((o) => o.slot_ref === slot);
  if (selected) {
    const existing = await findDuplicatePending(
      supabase,
      selected.venue_name,
      selected.court_name,
      selected.starts_at,
      minutes,
    );
    if (existing) {
      redirect("/bookings?notice=already_requested&ref=" + existing.id);
    }
  }

  // The RPC recomputes the quote and checks every block with the user's JWT.
  // Let it replay an existing key before considering any intervening changes.
  const { data, error } = await supabase.rpc("request_booking", {
    p_slot: slot, p_minutes: minutes, p_quote: total, p_key: key,
  });
  if (error) redirect(url + "&notice=" + failure(error) + "&key=" + key);
  const { data: row } = await supabase
    .from("bookings")
    .select("status")
    .eq("id", data)
    .maybeSingle();
  refreshBookings();
  const notice = row?.status === "confirmed" ? "confirmed_instant" : "received";
  redirect("/bookings?notice=" + notice + "&ref=" + data);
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

export async function cancelBookingAsManager(form: FormData) {
  const venue = form.get("venue");
  const id = form.get("booking");
  const reason = String(form.get("reason") ?? "").trim().replace(/\s+/g, " ");
  if (!uuid(venue) || !uuid(id) || reason.length < 3 || reason.length > 300 || /\p{C}/u.test(reason)) {
    redirect(uuid(venue) ? queueUrl(venue) + "&notice=invalid" : "/manager?invalid=1");
  }
  const { supabase } = await assignedVenue(venue);
  const { error } = await supabase.rpc("cancel_booking_as_manager", {
    p_booking: id, p_reason: reason,
  });
  refreshBookings();
  redirect(queueUrl(venue) + "&notice=" + (error ? failure(error) : "cancelled") + "&ref=" + id);
}
