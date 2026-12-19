const zone = "Asia/Karachi";
const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
const localClock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone,
});

export const today = (now = new Date()) => localDay.format(now);
export const clock = (instant: string) => localClock.format(new Date(instant));
export const price = (rupees: number) => "PKR " + rupees.toLocaleString("en-US");

export function validDay(day: unknown): day is string {
  if (typeof day !== "string" || !/^[1-9]\d{3}-\d\d-\d\d$/.test(day)) return false;
  const d = new Date(day);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

export function dayOffset(day: string, days: number) {
  const d = new Date(day);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const timeOptions = Array.from({ length: 49 }, (_, index) => ({
  value: index * 30,
  label: String(Math.floor(index / 2)).padStart(2, "0") + (index % 2 ? ":30" : ":00"),
}));

const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function searchDay(expression: string | null, now = new Date()) {
  const local = today(now);
  const value = expression?.trim().toLowerCase();
  if (!value) return null;
  if (value === "today" || value === "aaj") return local;
  if (value === "tomorrow" || value === "kal") return dayOffset(local, 1);
  if (value === "day_after_tomorrow" || value === "parson" || value === "parso") return dayOffset(local, 2);
  const weekday = weekdays.indexOf(value);
  if (weekday >= 0) return dayOffset(local, (weekday - new Date(local).getUTCDay() + 7) % 7);
  return validDay(value) && value >= local ? value : null;
}
