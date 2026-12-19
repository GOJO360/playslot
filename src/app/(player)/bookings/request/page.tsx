import { randomUUID } from "node:crypto";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookingFrame, BookingTime } from "../../../../components/booking/frame";
import Notice from "../../../../components/booking/notice";
import SubmitRequestButton from "../../../../components/booking/submit-button";
import { browseUrl } from "../../../../lib/availability/proximity";
import { findUrl, panel } from "../../../../components/calendar";
import { requireAccount } from "../../../../lib/auth/access";
import { openSlots } from "../../../../lib/availability/browse";
import { price, validDay } from "../../../../lib/availability/time";
import { submitRequest } from "../../../../lib/bookings/actions";
import { findDuplicatePending } from "../../../../lib/bookings/history";
import { durations, requestUrl, uuid } from "../../../../lib/bookings/links";

export const metadata = {
  title: "Confirm instant booking | PlaySlot",
  robots: { index: false, follow: false },
};

type Params = { date?: string; slot?: string; minutes?: string; notice?: string; key?: string };

export default async function Review({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { date, slot, notice } = params;
  const minutes = Number(params.minutes);
  if (!validDay(date) || !uuid(slot) || !durations.includes(minutes)) redirect("/find?notice=invalid");
  const { supabase } = await requireAccount("account", requestUrl(date, slot, minutes));
  const options = await openSlots(date);
  const choice = options?.find((o) => o.slot_ref === slot && o.max_minutes >= minutes);
  const duplicatePending = choice
    ? await findDuplicatePending(supabase, choice.venue_name, choice.court_name, choice.starts_at, minutes)
    : null;
  const back = choice ? browseUrl("/venues", { date, sport: choice.sport, area: choice.area }) : findUrl(date);
  const key = uuid(params.key) && notice === "failed" ? params.key : randomUUID();
  const blocks = minutes / 30;
  const total = choice ? (choice.price_pkr * minutes) / 30 : 0;

  return (
    <BookingFrame
      wide
      findHref={back}
      title="Confirm instant booking"
      subtitle="Verify your court, session time, and exact PKR total. Your slot is reserved immediately — payment is made at the venue."
    >
      {/* 3-step checkout progress indicator */}
      <ol
        aria-label="Booking progress"
        className="mb-6 grid grid-cols-3 gap-2 rounded-2xl border border-navy/10 bg-white p-3 text-xs font-bold"
      >
        <li className="flex items-center gap-2 text-slate-500">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-lime/50 text-navy">✓</span>
          <span className="truncate">1. Select slot</span>
        </li>
        <li className="flex items-center gap-2 text-navy" aria-current="step">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy text-lime">2</span>
          <span className="truncate">2. Confirm booking</span>
        </li>
        <li className="flex items-center gap-2 text-slate-400">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy/15 bg-ice text-slate-500">3</span>
          <span className="truncate">3. Instant ticket</span>
        </li>
      </ol>

      <Notice code={notice} />

      {choice ? (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left 7 columns: Reservation & Policy details */}
          <div className="space-y-4 lg:col-span-7">
            <section className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-lime/45 px-3 py-1 text-xs font-bold text-navy">
                  {choice.sport}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Demo venue · Pay at venue
                </span>
              </div>
              <h2 className="mt-3 break-words font-display text-2xl font-bold text-navy">
                {choice.venue_name}
              </h2>
              <p className="mt-1 break-words text-sm font-semibold text-slate-600">
                {choice.court_name} · {choice.area}, Lahore
              </p>

              <div className="mt-5 rounded-2xl border border-navy/10 bg-ice/70 p-4">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                  Selected session
                </p>
                <BookingTime start={choice.starts_at} minutes={minutes} />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-navy/10 bg-white p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-navy">Instant Booking · Pay at venue</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    Confirming immediately reserves every required 30-minute block atomically so no one else can double-book your court. Payment is collected at the venue.
                  </p>
                </div>
                <div className="rounded-2xl border border-navy/10 bg-white p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-navy">Free cancellation</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    You can withdraw a pending request or cancel a confirmed booking anytime before the start time from My bookings.
                  </p>
                </div>
              </div>
            </section>
          </div>

          {/* Right 5 columns: Sticky Price Summary & Final Submit */}
          <aside className="lg:sticky lg:top-6 lg:col-span-5">
            <section className="overflow-hidden rounded-3xl border border-navy/15 bg-white shadow-sm">
              <div className="bg-navy px-6 py-4 text-white">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-lime">Price summary</p>
                <h2 className="mt-0.5 font-display text-lg font-bold">Itemized PKR total</h2>
              </div>
              <div className="space-y-4 p-6">
                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-2 text-slate-600">
                    <dt>
                      Court rate ({blocks} × {price(choice.price_pkr)} / 30 min)
                    </dt>
                    <dd className="font-semibold tabular-nums text-navy">{price(total)}</dd>
                  </div>
                  <div className="flex justify-between gap-2 text-slate-600">
                    <dt>Online platform fee</dt>
                    <dd className="font-semibold text-navy">PKR 0</dd>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-navy/10 pt-3">
                    <dt className="font-bold text-navy">Total due at venue</dt>
                    <dd className="font-display text-2xl font-bold tabular-nums text-navy">{price(total)}</dd>
                  </div>
                </dl>

                {duplicatePending ? (
                  <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                    <p className="font-bold">
                      You already have a pending request (#{duplicatePending.id.slice(0, 8).toUpperCase()}) for this exact slot.
                    </p>
                    <Link
                      href={`/bookings?notice=already_requested&ref=${duplicatePending.id}`}
                      prefetch={false}
                      className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-navy px-4 py-2 text-xs font-bold text-lime hover:bg-navy/90"
                    >
                      View existing request →
                    </Link>
                  </div>
                ) : (
                  <form action={submitRequest} className="space-y-3 pt-1">
                    <input type="hidden" name="slot" value={slot} />
                    <input type="hidden" name="date" value={date} />
                    <input type="hidden" name="minutes" value={minutes} />
                    <input type="hidden" name="total" value={total} />
                    <input type="hidden" name="key" value={key} />
                    <SubmitRequestButton />
                  </form>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-navy/10 pt-4 text-xs font-bold">
                  <Link href={back} prefetch={false} className="underline underline-offset-4 hover:text-navy/70">
                    ← Edit selection
                  </Link>
                  <Link href="/bookings" prefetch={false} className="underline underline-offset-4 hover:text-navy/70">
                    My bookings
                  </Link>
                </div>
              </div>
            </section>
          </aside>
        </div>
      ) : (
        <section role="alert" className={panel + " space-y-4"}>
          <h2 className="font-display text-xl font-bold text-navy">
            {options ? "This interval is no longer open" : "Availability is temporarily unavailable"}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            {options
              ? "Another player's booking was approved, the venue blocked this block, or the start time passed. Choose another available time below."
              : "We could not verify live court availability right now. Please retry in a moment."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href={back}
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-navy hover:bg-[#a9d943]"
            >
              Browse other open times →
            </Link>
            <Link
              href="/bookings"
              prefetch={false}
              className="inline-flex min-h-11 items-center rounded-full border border-navy/20 bg-white px-5 py-2.5 text-sm font-bold text-navy hover:border-navy"
            >
              View my bookings
            </Link>
          </div>
        </section>
      )}
    </BookingFrame>
  );
}
