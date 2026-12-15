const zone = "Asia/Karachi";
const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
const localClock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone,
});

export const today = () => localDay.format(new Date());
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
