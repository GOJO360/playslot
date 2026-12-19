import type { Listing } from "../availability/browse";

const karachiClock12Fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Karachi",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatClock12(iso: string): string {
  return karachiClock12Fmt.format(new Date(iso));
}

function dayOffset(day: string, offset: number) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export type DateStripItem = {
  day: string;
  weekday: string;
  dayNum: string;
  month: string;
  isToday: boolean;
  isSelected: boolean;
};

export type TimePeriod = "Morning" | "Afternoon" | "Evening" | "Night";

export type TimelineTick = {
  ms: number;
  iso: string;
  label: string;
};

export type StartSlot = Listing["starts"][number];

const weekdayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short" });
const dayNumFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric" });
const monthFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "short" });
const karachiHourFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  hour: "2-digit",
  hour12: false,
});
const karachiDayFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function buildDateStrip(todayStr: string, selectedDate: string, days = 14): DateStripItem[] {
  const list: DateStripItem[] = [];
  for (let i = 0; i < days; i++) {
    const day = dayOffset(todayStr, i);
    const d = new Date(day + "T00:00:00Z");
    list.push({
      day,
      weekday: weekdayFmt.format(d),
      dayNum: dayNumFmt.format(d),
      month: monthFmt.format(d),
      isToday: i === 0,
      isSelected: day === selectedDate,
    });
  }
  return list;
}

export function timePeriod(isoStart: string): TimePeriod {
  const h = Number(karachiHourFmt.format(new Date(isoStart))) % 24;
  if (h >= 5 && h < 12) return "Morning";
  if (h >= 12 && h < 17) return "Afternoon";
  if (h >= 17 && h < 21) return "Evening";
  return "Night";
}

const periodOrder: TimePeriod[] = ["Morning", "Afternoon", "Evening", "Night"];

export function groupSlotsByPeriod(starts: StartSlot[]): { period: TimePeriod; slots: StartSlot[] }[] {
  const buckets = new Map<TimePeriod, StartSlot[]>();
  for (const s of starts) {
    const p = timePeriod(s.starts_at);
    const arr = buckets.get(p) ?? [];
    arr.push(s);
    buckets.set(p, arr);
  }
  return periodOrder
    .map((period) => ({ period, slots: buckets.get(period) ?? [] }))
    .filter((g) => g.slots.length > 0);
}

export function buildTimelineAxis(courts: Listing[]): TimelineTick[] {
  let minMs = Infinity;
  let maxMs = -Infinity;
  for (const c of courts) {
    for (const s of c.starts) {
      const ms = new Date(s.starts_at).getTime();
      if (ms < minMs) minMs = ms;
      if (ms > maxMs) maxMs = ms;
    }
  }
  if (!Number.isFinite(minMs) || !Number.isFinite(maxMs)) return [];
  const step = 30 * 60000;
  const ticks: TimelineTick[] = [];
  for (let ms = minMs; ms <= maxMs; ms += step) {
    const iso = new Date(ms).toISOString();
    ticks.push({ ms, iso, label: formatClock12(iso) });
  }
  return ticks;
}

export function isSlotValidForDuration(slot: Pick<StartSlot, "max_minutes"> | undefined, durationMinutes: number): boolean {
  return Boolean(slot && slot.max_minutes >= durationMinutes);
}

export function isTickInSelectedInterval(
  tickMs: number,
  selectedStartIso: string | null,
  durationMinutes: number,
): boolean {
  if (!selectedStartIso) return false;
  const startMs = new Date(selectedStartIso).getTime();
  const endMs = startMs + durationMinutes * 60000;
  return tickMs >= startMs && tickMs < endMs;
}

export function totalPricePkr(pricePer30Min: number, durationMinutes: number): number {
  return Math.round((pricePer30Min * durationMinutes) / 30);
}

export function intervalDetails(startIso: string, durationMinutes: number) {
  const from = new Date(startIso);
  const to = new Date(from.getTime() + durationMinutes * 60000);
  const startLabel = formatClock12(startIso);
  const endLabel = formatClock12(to.toISOString());
  const dateLabel = karachiDayFmt.format(from);
  const crossesMidnight = karachiDayFmt.format(from) !== karachiDayFmt.format(to);
  return { startLabel, endLabel, dateLabel, crossesMidnight };
}

export function isSamePendingRequest(
  existing: { venue_name: string; court_name: string; starts_at: string; minutes: number; status: string },
  candidate: { venue_name: string; court_name: string; starts_at: string; minutes: number },
): boolean {
  return (
    existing.status === "pending" &&
    existing.venue_name === candidate.venue_name &&
    existing.court_name === candidate.court_name &&
    existing.minutes === candidate.minutes &&
    new Date(existing.starts_at).getTime() === new Date(candidate.starts_at).getTime()
  );
}
