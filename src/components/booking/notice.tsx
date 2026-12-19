import Link from "next/link";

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
  ["confirmed", "Booking confirmed. The court interval is now reserved."],
  ["declined", "Booking request declined."],
  ["cancelled", "Booking cancelled and released."],
]);

export default function Notice({ code }: { code?: string }) {
  if (!code) return null;

  if (code === "received") {
    return (
      <section
        role="status"
        className="my-5 overflow-hidden rounded-3xl border border-navy/15 bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 bg-navy px-5 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lime text-base font-bold text-navy animate-[pulse_1.2s_ease-in-out_1] motion-reduce:animate-none"
              aria-hidden="true"
            >
              ✓
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-lime">Request submitted</p>
              <h2 className="font-display text-lg font-bold">Sent to venue manager for approval</h2>
            </div>
          </div>
          <span className="rounded-full bg-amber-300/20 px-3 py-1 text-xs font-bold text-amber-200">
            Pending approval
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm sm:px-6">
          <p className="text-slate-600">
            Your booking request is recorded below. Until approved by the venue manager, the slot remains open to other players.
          </p>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <Link href="/venues" className="rounded-full bg-lime px-4 py-2 text-navy hover:bg-[#a9d943]">
              Browse venues →
            </Link>
            <Link href="/account" prefetch={false} className="rounded-full border border-navy/20 px-4 py-2 text-navy hover:border-navy">
              My account
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const error = errors.get(code);
  const message = error ?? updates.get(code);
  if (!message) return null;
  return (
    <p
      role={error ? "alert" : "status"}
      className={
        "my-4 rounded-2xl border p-4 text-sm font-semibold " +
        (error ? "border-rose-200 bg-rose-50 text-rose-950" : "border-lime bg-lime/30 text-navy")
      }
    >
      {message}
    </p>
  );
}
