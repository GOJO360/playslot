import Link from "next/link";
import PageEffects from "../../../components/page-effects";
import Notice from "../../../components/booking/notice";
import { durations, requestUrl } from "../../../lib/bookings/links";
import { directory } from "../../../lib/availability/directory";
import { browseUrl, distinct, sameSport, sports } from "../../../lib/availability/proximity";
import { DirectoryCards } from "../../../components/directory";
import { CalendarHeader, panel } from "../../../components/calendar";
import { openSlots } from "../../../lib/availability/browse";
import { clock, price, today, validDay } from "../../../lib/availability/time";

export const metadata = { title: "Open slots | PlaySlot" };

export default async function FindPage({ searchParams }: {
  searchParams: Promise<{ date?: string; notice?: string; sport?: string; area?: string }>;
}) {
  const { date: requested, notice, sport: s, area: a } = await searchParams;
  const date = validDay(requested) && requested >= today() ? requested : today();
  const sport = typeof s === "string" ? s : "", area = typeof a === "string" ? a : "";
  const [all, venues] = await Promise.all([openSlots(date), directory()]);
  const slots = all?.filter(row => (!sport || sameSport(row.sport, sport)) && (!area || row.area === area)) ?? null;
  const filters = { sport, area, sports: distinct([...sports, ...(all ?? []).map(row => row.sport), ...(sport ? [sport] : [])]), areas: distinct([...(venues ?? []).map(v=>v.area), ...(all ?? []).map(row=>row.area), ...(area ? [area] : [])]) };

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 sm:px-7">
      <CalendarHeader date={date} title="Find a slot" filters={filters} />
      <Notice code={notice} />
      <Link href={browseUrl("/venues", { date, sport, area })} className="mb-5 inline-block text-sm font-bold underline underline-offset-4">Browse venues</Link>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">Demo open slots{slots && " (" + slots.length + ")"}</h2>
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
      <DirectoryCards venues={venues} sport={sport} area={area} />
      <PageEffects key={browseUrl("/find", { date, sport, area })} findHref="#find-day" />
    </main>
  );
}
