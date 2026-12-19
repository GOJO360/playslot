import Link from "next/link";
import { price } from "../../lib/availability/time";
import { intervalDetails } from "../../lib/bookings/arena";
import type { Booking } from "../../lib/bookings/history";
import PrintTicketButton from "./print-ticket";

const errors = new Map([
  ["conflict", "Scheduling conflict. One or more blocks are already reserved or manually blocked."],
  ["expired", "The start time has passed. This request can no longer be changed."],
  ["price_changed", "The court price has changed. A new request is needed at the current price."],
  ["already_decided", "This booking has already been updated. Check its current status below."],
  ["forbidden", "You don’t have permission to change this booking."],
  ["key_reused", "This submission was already used for a different request. Choose the time again."],
  ["invalid", "Check the selected court, start time and duration."],
  ["instant_booking_disabled", "Instant booking is not enabled for this venue yet. Please choose an available participating or demo venue."],
  ["overlap_existing", "You already have an active reservation or pending request overlapping this time on this court."],
  ["failed", "The change could not be verified. Check the booking status before retrying."],
]);

const updates = new Map([
  ["confirmed", "Booking confirmed. The court interval is now reserved."],
  ["declined", "Booking request declined."],
  ["cancelled", "Booking cancelled and released."],
]);

export default function Notice({ code, booking }: { code?: string; booking?: Booking | null }) {
  if (!code) return null;

  if (code === "confirmed_instant" || code === "received" || code === "already_requested") {
    const isInstant = code === "confirmed_instant";
    const isDuplicate = code === "already_requested";
    const timing = booking ? intervalDetails(booking.starts_at, booking.minutes) : null;
    return (
      <section
        role="status"
        aria-label={isInstant ? "Confirmed reservation ticket" : "Booking request ticket"}
        className="ticket-pop my-5 overflow-hidden rounded-2xl border-2 border-dashed border-volt bg-white shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 bg-obsidian px-5 py-3.5 text-glacier sm:px-6">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-volt text-sm font-extrabold text-obsidian"
              aria-hidden="true"
            >
              ✓
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-volt">
                {isInstant ? "Instant Booking Confirmed" : isDuplicate ? "Already booked / requested" : "Request submitted"}
              </p>
              <h2 className="font-display text-lg font-bold uppercase sm:text-xl">
                {isInstant
                  ? "Your court is locked in — payment at venue"
                  : isDuplicate
                    ? "Your active booking or request already exists"
                    : "Sent to venue manager for approval"}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {booking && (
              <span className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                #{booking.id.slice(0, 8).toUpperCase()}
              </span>
            )}
            <span
              className={
                isInstant
                  ? "rounded-full bg-emerald-g/20 px-3 py-1 text-xs font-bold text-emerald-g"
                  : "rounded-full bg-amber-g/20 px-3 py-1 text-xs font-bold text-amber-g"
              }
            >
              {isInstant ? "Confirmed" : "Pending approval"}
            </span>
          </div>
        </div>

        {booking && timing && (
          <div className="grid gap-3 border-b border-dashed border-navy/15 bg-ice/60 px-5 py-4 text-sm sm:grid-cols-3 sm:px-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Venue &amp; court</p>
              <p className="mt-0.5 font-display font-bold text-navy">{booking.venue_name}</p>
              <p className="text-xs text-slate-600">
                {booking.court_name} · {booking.sport} · {booking.area}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Date &amp; time (PKT)</p>
              <p className="mt-0.5 font-bold text-navy">{timing.dateLabel}</p>
              <p className="text-xs font-semibold tabular-nums text-slate-700">
                {timing.startLabel} – {timing.endLabel}
                {timing.crossesMidnight && " (+1d)"} · {booking.minutes} min
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Quoted total</p>
              <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-navy">
                {price(booking.quote_pkr)}
              </p>
              <p className="text-[11px] text-slate-600">
                {isInstant
                  ? "Simulated demo reservation — no actual payment is required."
                  : "Pay at venue after approval (simulated demo)"}
              </p>
              {isInstant && (
                <div className="mt-2">
                  <PrintTicketButton />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs sm:px-6">
          <p className="text-slate-600">
            Not yet confirmed — the venue manager must approve this request. Until then, the slot remains open to other players.
          </p>
          <div className="flex flex-wrap gap-2.5 font-bold">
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
