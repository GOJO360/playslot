const errors = new Map([
  ["conflict", "Scheduling conflict. One or more blocks are already reserved or manually blocked."],
  ["expired", "The start time has passed. This request can no longer be changed."],
  ["price_changed", "The court price has changed. A new request is needed at the current price."],
  ["already_decided", "This booking has already been updated. Check its current status below."],
  ["forbidden", "You don’t have permission to change this booking."],
  ["key_reused", "This submission was already used for a different request. Choose the time again."],
  ["invalid", "Check the selected court, start time and duration."],
  ["failed", "The change could not be verified. Check the booking status before retrying."],
]);

const updates = new Map([
  ["received", "Request received. Check its current status below."],
  ["confirmed", "Booking confirmed. The time is now reserved."],
  ["declined", "Request declined."],
  ["cancelled", "Booking cancelled."],
]);

export default function Notice({ code }: { code?: string }) {
  if (!code) return null;
  const error = errors.get(code);
  const message = error ?? updates.get(code);
  if (!message) return null;
  return <p role={error ? "alert" : "status"}
    className={"my-4 rounded-xl p-4 text-sm font-semibold " + (error ? "bg-red-50 text-red-900" : "bg-lime/30")}>
    {message}
  </p>;
}
