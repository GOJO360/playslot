import { sameSport, anyArea } from "../availability/proximity";
import type { Extraction } from "./provider";
import type { OpenSlot } from "../availability/browse";
import { clock, searchDay } from "../availability/time";
import { durations, requestUrl } from "../bookings/links";

const questions = {
  sport: "Which sport would you like to play?",
  area: "Which area should I search in?",
  date: "Which upcoming date should I check?",
  time: "What start and end times work for each teammate in Karachi time, including AM or PM?",
  duration: "How long do you want to play?",
  budget: "What is the maximum total price in PKR for the whole session?",
};

function minute(time: string | null) {
  if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function clarify(field: keyof typeof questions) {
  return { kind: "clarify" as const, field, message: questions[field] };
}

function safeLabel(value: string | null, max: number) {
  return value && value.length <= max && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} .&’'()/,-]*$/u.test(value.trim());
}

export function interpret(input: Extraction, now = new Date()) {
  const { ambiguous, sport, area, windows, durationMinutes, maxTotalPkr: budget } = input;
  if (ambiguous !== "none") return clarify(ambiguous);
  if (!sport || !safeLabel(sport, 40)) return clarify("sport");
  if (!area || !safeLabel(area, 120)) return clarify("area");
  const day = searchDay(input.date, now);
  if (!day) return clarify("date");
  if (!windows.length) return clarify("time");

  // An exact start without a length searches one standard block. Ranges need a duration.
  const exact = windows.length === 1 && windows[0].end === null;
  const minutes = durationMinutes ?? (exact ? 30 : null);
  let start = 0, end = 1440;
  for (const window of windows) {
    const from = minute(window.start);
    const until = exact && from !== null && minutes
      ? from + minutes
      : window.end === "24:00" ? 1440 : minute(window.end);
    if (from === null || until === null || until > 1440 || until <= from) return clarify("time");
    start = Math.max(start, from);
    end = Math.min(end, until);
  }
  if (start >= end) return {
    kind: "window" as const,
    message: "Your teammates’ times don’t overlap. One person finishes at " + localTime(end) +
      " and another starts at " + localTime(start) + " PKT. Try a different range.",
  };
  if (!minutes || !durations.includes(minutes)) return clarify("duration");
  if (budget !== null && (!Number.isSafeInteger(budget) || budget <= 0)) return clarify("budget");
  if (end - start < minutes) return {
    kind: "window" as const,
    message: "You only have " + (end - start) + " minutes together. The full " + minutes + " minutes won’t fit.",
  };
  return { kind: "ready" as const, day, sport: sport.trim(), area: area.trim(), start, end, minutes, budget };
}

export type Criteria = Extract<ReturnType<typeof interpret>, { kind: "ready" }>;
const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

function eligibleTotal(criteria: Criteria, row: OpenSlot) {
  const { minutes, start, end, budget } = criteria;
  // booking_options already checks contiguous open blocks on this court.
  if (row.max_minutes < minutes || !sameSport(row.sport, criteria.sport)) return null;
  const from = minute(clock(row.starts_at));
  const total = row.price_pkr * (minutes / 30);
  if (from === null || from < start || from + minutes > end || (budget !== null && total > budget)) return null;
  return total;
}

export function matches(criteria: Criteria, rows: OpenSlot[]) {
  const { day, minutes } = criteria;
  const cards = [];
  for (const row of rows) {
    if (!anyArea(criteria.area) && normalize(row.area) !== normalize(criteria.area)) continue;
    const total = eligibleTotal(criteria, row);
    if (total === null) continue;
    cards.push({
      venue: row.venue_name, area: row.area, court: row.court_name, sport: row.sport,
      start: row.starts_at, minutes, total, href: requestUrl(day, row.slot_ref, minutes),
    });
  }
  return cards;
}

// Only labels from the same live public projection are eligible for an area change.
export function otherAreas(criteria: Criteria, rows: OpenSlot[]) {
  const areas = new Map<string, string>();
  for (const row of rows) {
    const area = row.area.trim();
    if (normalize(area) !== normalize(criteria.area) && safeLabel(area, 120) &&
        eligibleTotal(criteria, row) !== null) areas.set(normalize(area), area);
  }
  return [...areas.values()].sort();
}

export function localTime(minute: number) {
  return [Math.floor(minute / 60), minute % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export type RecentSearch = {
  id: string; sport: string; area: string; previous_area: string | null;
  play_date: string; start_minute: number; end_minute: number;
  duration_minutes: number; max_total_pkr: number | null;
  outcome: "matches" | "no_match"; result_count: number;
  model: string; prompt_version: number;
};

// Inputs are newest first. A recheck replaces the old count in the recent list.
export function distinctRecent(items: RecentSearch[]) {
  const latest = new Map<string, RecentSearch>();
  for (const item of items) {
    const key = JSON.stringify([normalize(item.sport), normalize(item.area), item.play_date,
      item.start_minute, item.end_minute, item.duration_minutes, item.max_total_pkr]);
    if (!latest.has(key)) latest.set(key, item);
    if (latest.size === 50) break;
  }
  return [...latest.values()];
}

export type SearchResponse =
  | (Extract<ReturnType<typeof interpret>, { kind: "clarify" }> & { continuation: string })
  | Extract<ReturnType<typeof interpret>, { kind: "window" }>
  | { kind: "error" | "login" | "limit"; message: string }
  | { kind: "results"; day: string; cards: ReturnType<typeof matches>; saved: RecentSearch; areas: string[] };
