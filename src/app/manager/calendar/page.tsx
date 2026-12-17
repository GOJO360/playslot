import PageEffects from "../../../components/page-effects";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarHeader, field, panel, primary } from "../../../components/calendar";
import { CourtForm, Scope } from "../../../components/manager/court-form";
import { publish, setBlocked } from "../../../lib/availability/actions";
import { assignedVenue, calendarUrl, type Block, type Court } from "../../../lib/availability/manager";
import { clock, price, timeOptions, today, validDay } from "../../../lib/availability/time";

export const metadata = { title: "Venue calendar | PlaySlot" };

const messages = new Map([
  ["unavailable", "This slot is no longer editable. Check the updated calendar."],
  ["saved", "Court saved."], ["blocked", "Slot blocked. Players can no longer see it."],
  ["reopened", "Slot reopened."], ["published", "New slots published. Existing blocks were kept."],
  ["unchanged", "Already published. No slots changed."],
  ["invalid", "Check the court details and enter a positive price in whole rupees."],
  ["duplicate", "A court with that name already exists here."],
  ["range", "Choose an end time later than the start time."],
  ["failed", "Could not save the change. Check your access and try again."],
]);

type Params = { venue?: string; date?: string; court?: string; notice?: string };

export default async function Calendar({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { venue, supabase } = await assignedVenue(params.venue ?? "");
  const date = params.date ?? today();
  if (!validDay(date)) redirect("/manager?invalid=1");
  const { data, error } = await supabase.from("courts")
    .select("id, name, sport, price_pkr").eq("venue_id", venue.id).order("name");
  if (error) throw new Error("Could not load courts.");
  const courts: Court[] = data;
  const court = params.court ? courts.find(c => c.id === params.court) : courts[0];
  if (params.court && !court) redirect("/manager?denied=1");
  const notice = messages.get(params.notice ?? "");
  const problem = ["invalid", "duplicate", "range", "failed", "unavailable"].includes(params.notice ?? "");
  const scope = { venue: venue.id, date, court: court?.id };

  let slots: Block[] = [];
  if (court) {
    const result = await supabase.from("court_slots")
      .select("starts_at, ends_at, blocked, booking_id").eq("court_id", court.id)
      .eq("play_date", date).order("starts_at");
    if (result.error) throw new Error("Could not load the calendar.");
    slots = result.data;
  }
  const reserved = slots.filter(s => s.booking_id).length;
  const blocked = slots.filter(s => s.blocked).length;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-7">
      <CalendarHeader {...scope} title={venue.name} />
      {notice && <p role={problem ? "alert" : "status"}
        className={"mb-5 rounded-xl p-4 text-sm font-semibold " + (problem ? "bg-red-50 text-red-900" : "bg-lime/30")}>
        {notice}
      </p>}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(260px,0.85fr)_minmax(0,1.5fr)]">
        <aside className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold tracking-tight">Courts</h2>
            <Link className="text-sm font-bold underline underline-offset-4" prefetch={false}
              href={"/manager/requests?venue=" + venue.id}>Requests</Link>
          </div>
          <nav aria-label="Choose a court" className="my-4 space-y-2">
            {courts.map(c => (
              <Link key={c.id} href={calendarUrl(venue.id, date, c.id)} prefetch={false}
                aria-current={court?.id === c.id ? "page" : undefined}
                className={"block break-words rounded-xl border p-3 " +
                  (court?.id === c.id ? "border-navy bg-ice" : "border-navy/10 hover:border-navy/50")}>
                <span className="block font-bold">{c.name}</span>
                <span className="text-sm text-slate-600">{c.sport} · {price(c.price_pkr)} / 30 min</span>
              </Link>
            ))}
          </nav>
          {court && <details key={court.id} className="mb-3 border-b pb-3">
            <summary className="cursor-pointer py-1 text-sm font-semibold">Edit court</summary>
            <CourtForm venue={venue.id} date={date} court={court} />
          </details>}
          <details open={!court} key={courts.length}>
            <summary className="cursor-pointer py-1 text-sm font-semibold">Add court</summary>
            <CourtForm venue={venue.id} date={date} />
          </details>
        </aside>
        {court ? (
          <div className="min-w-0 space-y-5">
            <section className={panel}>
              <h2 className="break-words text-2xl font-bold tracking-tight">{court.name}</h2>
              <p className="mt-1 text-sm text-slate-600">30-minute slots · Karachi time · {date}</p>
              <form action={publish} className="mt-4 grid grid-cols-2 gap-3 text-sm font-semibold">
                <Scope {...scope} />
                <label>Start time
                  <select className={field} name="start" defaultValue="1080">
                    {timeOptions.slice(0, -1).map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </label>
                <label>End time
                  <select className={field} name="end" defaultValue="1200">
                    {timeOptions.slice(1).map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </label>
                <button className={primary + " col-span-2"}>Publish slots</button>
              </form>
            </section>
            <section className={panel}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold tracking-tight">Published slots</h2>
                <span className="text-sm text-slate-600">{slots.length - blocked - reserved} open · {reserved} reserved · {blocked} blocked</span>
              </div>
              {!slots.length && <p className="text-sm text-slate-600">No slots published for this day.</p>}
              <ul className="divide-y">
                {slots.map(s => (
                  <li key={s.starts_at} className="flex items-center justify-between gap-2 py-3">
                    <div className="font-bold tabular-nums">
                      {clock(s.starts_at)} – {clock(s.ends_at)}
                      <span className={"mt-1 block text-xs " + (s.booking_id ? "text-blue-800" : s.blocked ? "text-amber-800" : "text-emerald-800")}>
                        {s.booking_id ? "Reserved" : s.blocked ? "Blocked" : "Open"}
                      </span>
                    </div>
                    {!s.booking_id && <form action={setBlocked}>
                      <Scope {...scope} />
                      <input type="hidden" name="start" value={s.starts_at} />
                      <button name="intent" value={s.blocked ? "reopen" : "block"}
                        className="min-h-11 rounded-full border border-navy/20 px-4 text-sm font-bold hover:bg-ice">
                        {s.blocked ? "Reopen" : "Block"}
                      </button>
                    </form>}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : <p className={panel}>Create your first court to publish availability here.</p>}
      </div>
      <PageEffects />
    </main>
  );
}
