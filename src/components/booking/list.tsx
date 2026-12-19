import Link from "next/link";
import { price } from "../../lib/availability/time";
import { cancelBooking, cancelBookingAsManager, decideBooking } from "../../lib/bookings/actions";
import type { Booking, BookingParams } from "../../lib/bookings/history";
import { queueUrl } from "../../lib/bookings/links";
import { panel, primary } from "../calendar";
import { BookingTime } from "./frame";
import Notice from "./notice";

const colors = {
  pending: "bg-amber-100 text-amber-950 border border-amber-300/60",
  confirmed: "bg-lime/60 text-navy border border-navy/15",
  declined: "bg-rose-100 text-rose-900 border border-rose-200",
  cancelled: "bg-slate-100 text-slate-700 border border-slate-200",
  expired: "bg-slate-100 text-slate-700 border border-slate-200",
  completed: "bg-blue-100 text-blue-900 border border-blue-200",
};

const labels: Record<keyof typeof colors, string> = {
  pending: "Pending approval",
  confirmed: "Confirmed",
  declined: "Declined",
  cancelled: "Cancelled",
  expired: "Expired",
  completed: "Completed",
};

export default function BookingList({ items, page, hasNext, params, venue }: {
  items: Booking[]; page: number; hasNext: boolean; params: BookingParams; venue?: string;
}) {
  const url = venue ? queueUrl(venue) + "&page=" : "/bookings?page=";
  const refBooking = params.ref ? items.find((b) => b.id === params.ref) ?? null : null;
  return (
    <>
      <Notice code={params.notice} booking={refBooking} />
      {!items.length && <p className={panel}>No bookings on this page.</p>}
      <ul className="space-y-4">
        {items.map(b => (
          <li key={b.id} className={panel + (params.ref === b.id ? " ring-2 ring-navy/20" : "")}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={"rounded-full px-3 py-1 text-xs font-bold " + colors[b.status]}>
                {labels[b.status]}
              </span>
              <span className="font-mono text-xs text-slate-600">#{b.id.slice(0, 8).toUpperCase()}</span>
            </div>
            <h2 className="mt-4 break-words text-lg font-bold">{b.venue_name} · {b.area}</h2>
            <p className="break-words text-sm text-slate-600">{b.court_name} · {b.sport}</p>
            <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
              <BookingTime start={b.starts_at} minutes={b.minutes} />
              <div>
                <p className="text-sm text-slate-600">Quoted total</p>
                <p className="text-xl font-bold tracking-tight">{price(b.quote_pkr)}</p>
              </div>
            </div>
            {venue && b.status === "pending" && (
              <form action={decideBooking} className="mt-5 flex gap-3 border-t pt-4">
                <input type="hidden" name="venue" value={venue} />
                <input type="hidden" name="booking" value={b.id} />
                <button name="decision" value="approve" className={primary + " flex-1"}>Approve</button>
                <button name="decision" value="decline"
                  className="flex-1 rounded-full border border-navy/25 px-4 font-bold hover:bg-ice">Decline</button>
              </form>
            )}
            {venue && b.status === "confirmed" && (
              <details className="mt-5 border-t pt-4 text-sm">
                <summary className="cursor-pointer font-bold text-red-800">Cancel confirmed booking</summary>
                <form action={cancelBookingAsManager} className="mt-3 space-y-3">
                  <input type="hidden" name="venue" value={venue} />
                  <input type="hidden" name="booking" value={b.id} />
                  <label className="block text-xs font-bold text-slate-600">
                    Reason (required, e.g. maintenance or weather)
                    <input
                      type="text"
                      name="reason"
                      minLength={3}
                      maxLength={300}
                      required
                      placeholder="Court maintenance or rain"
                      className="mt-1 w-full rounded-xl border border-navy/20 px-3 py-2 text-sm text-navy"
                    />
                  </label>
                  <button className="rounded-full bg-red-800 px-5 py-2.5 font-bold text-white">
                    Confirm cancellation &amp; release slot
                  </button>
                </form>
              </details>
            )}
            {!venue && b.can_cancel && (
              <details className="mt-5 border-t pt-4 text-sm">
                <summary className="cursor-pointer font-bold">
                  {b.status === "pending" ? "Cancel request" : "Cancel booking"}
                </summary>
                <p className="my-3 text-slate-600">
                  {b.status === "pending" ? "Withdraw this request?" : "Release your reserved time for other players?"}
                </p>
                <form action={cancelBooking}>
                  <input type="hidden" name="booking" value={b.id} />
                  <button className="rounded-full bg-red-800 px-5 py-3 font-bold text-white">Confirm cancellation</button>
                </form>
              </details>
            )}
          </li>
        ))}
      </ul>
      <nav className="mt-6 flex justify-center gap-8 text-sm font-bold underline" aria-label="Booking pages">
        {page > 1 && <Link href={url + (page - 1)} prefetch={false}>Previous page</Link>}
        {hasNext && <Link href={url + (page + 1)} prefetch={false}>Next page</Link>}
      </nav>
    </>
  );
}
