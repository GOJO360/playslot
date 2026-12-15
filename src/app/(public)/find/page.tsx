import { redirect } from "next/navigation";
import { CalendarHeader, panel } from "../../../components/calendar";
import { openSlots } from "../../../lib/availability/browse";
import { clock, price, today, validDay } from "../../../lib/availability/time";

export const metadata = { title: "Open slots | PlaySlot" };

export default async function FindPage({ searchParams }: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: requested } = await searchParams;
  const date = requested ?? today();
  if (!validDay(date)) redirect("/find");
  const slots = await openSlots(date);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-7">
      <CalendarHeader date={date} title="Find an open slot" />
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">Open slots{slots && " (" + slots.length + ")"}</h2>
        <p className="text-sm text-slate-600">30 minutes each · Karachi time</p>
      </div>
      {!slots ? (
        <p className={panel} role="alert">Availability is temporarily unavailable. Please try again later.</p>
      ) : !slots.length ? (
        <p className={panel}>No upcoming slots on this date. Try another day.</p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {slots.map((slot, i) => (
            <li key={i} className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-bold tracking-tight tabular-nums">
                  {clock(slot.starts_at)} – {clock(slot.ends_at)}
                </h3>
                <span className="rounded-full bg-lime px-3 py-1.5 text-sm font-bold">{price(slot.price_pkr)}</span>
              </div>
              <p className="mt-4 break-words font-bold">{slot.venue_name} · {slot.area}</p>
              <p className="mt-1 break-words text-sm text-slate-600">{slot.court_name} · {slot.sport}</p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
