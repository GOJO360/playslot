import type { Extraction } from "./provider";
import type { OpenSlot } from "../availability/browse";
import { clock, searchDay } from "../availability/time";
import { durations, requestUrl } from "../bookings/links";

const questions = {
  sport: "Which sport would you like to play?",
  area: "Which area should I search in?",
  date: "Which upcoming date should I check?",
  time: "What start and end times work for each teammate in Karachi time, including AM or PM?",
  duration: "How long do you want to play — 30, 60 or 90 minutes?",
  budget: "What is the maximum total price in PKR for the whole session?",
};

function minute(time: string | null) {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function clarify(field: keyof typeof questions) {
  return { kind: "clarify" as const, message: questions[field] };
}

export function interpret(input: Extraction, now = new Date()) {
  const { ambiguous, sport, area, windows, durationMinutes: minutes, maxTotalPkr: budget } = input;
  if (ambiguous !== "none") return clarify(ambiguous);
  if (!sport) return clarify("sport");
  if (!area) return clarify("area");
  const day = searchDay(input.date, now);
  if (!day) return clarify("date");
  if (!windows.length) return clarify("time");

  let start = 0, end = 1440;
  for (const window of windows) {
    const from = minute(window.start);
    const until = window.end === "24:00" ? 1440 : minute(window.end);
    if (from === null || until === null || until <= from) return clarify("time");
    start = Math.max(start, from);
    end = Math.min(end, until);
  }
  if (start >= end) return {
    kind: "window" as const, message: "Your teammates’ times don’t overlap. There’s no shared window on this day.",
  };
  if (!minutes || !durations.includes(minutes)) return clarify("duration");
  if (budget !== null && budget <= 0) return clarify("budget");
  if (end - start < minutes) return {
    kind: "window" as const,
    message: "You only have " + (end - start) + " minutes together. The full " + minutes + " minutes won’t fit.",
  };
  return { kind: "ready" as const, day, sport, area, start, end, minutes, budget };
}

type Criteria = Extract<ReturnType<typeof interpret>, { kind: "ready" }>;
const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export function matches(criteria: Criteria, rows: OpenSlot[]) {
  const { day, start, end, minutes, budget } = criteria;
  const cards = [];
  for (const row of rows) {
    // booking_options already checks contiguous open blocks on this court.
    if (row.max_minutes < minutes || normalize(row.sport) !== normalize(criteria.sport) ||
        normalize(row.area) !== normalize(criteria.area)) continue;
    const from = minute(clock(row.starts_at));
    const total = row.price_pkr * (minutes / 30);
    if (from === null || from < start || from + minutes > end || (budget !== null && total > budget)) continue;
    cards.push({
      venue: row.venue_name, area: row.area, court: row.court_name, sport: row.sport,
      start: row.starts_at, minutes, total, href: requestUrl(day, row.slot_ref, minutes),
    });
  }
  return cards;
}

export type SearchResponse =
  | Exclude<ReturnType<typeof interpret>, { kind: "ready" }>
  | { kind: "error" | "login" | "limit"; message: string }
  | { kind: "results"; day: string; cards: ReturnType<typeof matches> };
