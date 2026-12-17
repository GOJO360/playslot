import Link from "next/link";
import PageEffects from "../../../components/page-effects";
import Notice from "../../../components/booking/notice";
import { durations, requestUrl } from "../../../lib/bookings/links";
import { redirect } from "next/navigation";
import { CalendarHeader, panel } from "../../../components/calendar";
import { openSlots } from "../../../lib/availability/browse";
import { clock, price, today, validDay } from "../../../lib/availability/time";

export const metadata = { title: "Open slots | PlaySlot" };

export default async function FindPage({ searchParams }: {
  searchParams: Promise<{ date?: string; notice?: string }>;
}) {
  const { date: requested, notice } = await searchParams;
  const date = requested ?? today();
  if (!validDay(date)) redirect("/find");
  const slots = await openSlots(date);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-7">
      <CalendarHeader date={date} title="Find an open slot" />
      <Notice code={notice} />
      <Link href={"/venues?date=" + date} className="mb-5 inline-block text-sm font-bold underline underline-offset-4">Browse venues</Link>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">Open slots{slots && " (" + slots.length + ")"}</h2>
        <p className="text-sm text-slate-600">Choose a duration · Total price in PKR</p>
      </div>
      {!slots ? (
        <p className={panel} role="alert">Availability is temporarily unavailable. Please try again later.</p>
      ) : !slots.length ? (
        <p className={panel}>No upcoming slots on this date. Try another day.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {slots.map(slot => (
            <li key={slot.slot_ref} className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-bold tracking-tight tabular-nums">
                  {clock(slot.starts_at)} <span className="text-sm font-normal text-slate-600">start · PKT</span>
                </h3>
                <span className="rounded-full bg-lime px-3 py-1.5 text-sm font-bold">{slot.sport}</span>
              </div>
              <p className="mt-4 break-words font-bold">{slot.venue_name} · {slot.area}</p>
              <p className="mt-1 break-words text-sm text-slate-600">{slot.court_name}</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {durations.filter(n => n <= slot.max_minutes).map(n => (
                  <Link key={n} href={requestUrl(date, slot.slot_ref, n)} prefetch={false}
                    className="rounded-xl border border-navy/20 bg-ice py-3 text-center hover:border-navy hover:bg-lime focus-visible:bg-lime">
                    <span className="block text-sm font-bold">{n} min</span>
                    <span className="mt-1 block break-words text-xs">{price(slot.price_pkr * n / 30)}</span>
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <PageEffects key={date} findHref="#find-day" />
    </main>
  );
}
