"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { assignedVenue, calendarUrl } from "./manager";
import { validDay } from "./time";

function field(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function context(form: FormData, creating = false) {
  const venue = field(form, "venue");
  const { supabase } = await assignedVenue(venue);
  const date = field(form, "date");
  const court = field(form, "court");
  if (!validDay(date)) redirect("/manager?invalid=1");

  // Check the pair, even if this manager has several assignments.
  if (!creating) {
    const { data, error } = await supabase.from("courts").select("id")
      .eq("id", court).eq("venue_id", venue).maybeSingle();
    if (error || !data) redirect("/manager?denied=1");
  }

  function finish(notice: string, selected = court): never {
    revalidatePath("/manager");
    revalidatePath("/manager/calendar");
    revalidatePath("/find");
    redirect(calendarUrl(venue, date, selected, notice));
  }
  return { supabase, venue, date, court, finish };
}

export async function saveCourt(form: FormData) {
  const creating = !form.has("court");
  const { supabase, venue, court, finish } = await context(form, creating);
  const name = field(form, "name");
  const sport = field(form, "sport");
  const amount = field(form, "price");
  const price_pkr = Number(amount);
  if (!name || name.length > 70 || !sport || sport.length > 40 ||
      !/^\d+$/.test(amount) || price_pkr < 1 || price_pkr > 2147483647) {
    return finish("invalid");
  }

  const details = { name, sport, price_pkr };
  const query = creating
    ? supabase.from("courts").insert({ ...details, venue_id: venue })
    : supabase.from("courts").update(details).eq("venue_id", venue).eq("id", court);
  const { data, error } = await query.select("id").single();
  if (error) return finish(error.code === "23505" ? "duplicate" : "failed");
  finish("saved", data.id);
}

export async function publish(form: FormData) {
  const { supabase, court, date, finish } = await context(form);
  const start = field(form, "start");
  const end = field(form, "end");
  const minutes = (s: string) => /^\d{1,4}$/.test(s) && +s <= 1440 && +s % 30 === 0;
  if (!minutes(start) || !minutes(end) || +start >= +end) return finish("range");

  const { data, error } = await supabase.rpc("publish_slots", {
    p_court: court, p_date: date, p_start: +start, p_end: +end,
  });
  finish(error ? "failed" : data === 0 ? "unchanged" : "published");
}

export async function setBlocked(form: FormData) {
  const { supabase, court, date, finish } = await context(form);
  const start = field(form, "start");
  const intent = field(form, "intent");
  if (!Number.isFinite(Date.parse(start)) || !["block", "reopen"].includes(intent)) {
    return finish("invalid");
  }
  const { error } = await supabase.from("court_slots")
    .update({ blocked: intent === "block" })
    .is("booking_id", null)
    .eq("court_id", court).eq("play_date", date).eq("starts_at", start)
    .select("starts_at").single();
  finish(error ? "unavailable" : intent === "block" ? "blocked" : "reopened");
}
