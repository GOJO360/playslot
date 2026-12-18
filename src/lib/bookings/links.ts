import { validDay } from "../availability/time";

export const durations = [30, 60, 90];
export function uuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

export function requestUrl(date: string, slot: string, minutes: number) {
  return "/bookings/request?" + new URLSearchParams({ date, slot, minutes: String(minutes) });
}

// Rebuild only known local targets. Never redirect to an arbitrary form value.
export function loginTarget(value: unknown) {
  if (value === "manager") return "/manager";
  if (value === "/admin" || value === "/list-venue" || value === "/bookings" || value === "/ask") return value;
  if (typeof value === "string" && value.startsWith("/bookings/request?")) {
    const params = new URLSearchParams(value.split("?")[1]);
    const date = params.get("date");
    const slot = params.get("slot");
    const minutes = Number(params.get("minutes"));
    if (validDay(date) && uuid(slot) && durations.includes(minutes)) {
      return requestUrl(date, slot, minutes);
    }
  }
  return "/account";
}

export function queueUrl(venue: string) {
  return "/manager/requests?venue=" + encodeURIComponent(venue);
}
