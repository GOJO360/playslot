import Link from "next/link";
import { panel, primary } from "../../components/calendar";
import { Dashboard, LoadError } from "../../components/dashboard/frame";
import NotificationsCard from "../../components/dashboard/notifications-card";
import { requireAccount } from "../../lib/auth/access";
import { calendarUrl } from "../../lib/availability/manager";
import { today } from "../../lib/availability/time";
import { queueUrl } from "../../lib/bookings/links";

export const metadata = { title: "My venues | PlaySlot" };

type Summary = {
  venue_id: string; play_date: string; pending: number;
  open_blocks: number; reserved: number; blocked: number;
};

export default async function ManagerPage({ searchParams }: {
  searchParams: Promise<{ denied?: string; invalid?: string }>;
}) {
  const { denied, invalid } = await searchParams;
  const { venues, supabase } = await requireAccount("manager");
  const [dashRes, ...opsResults] = await Promise.all([
    supabase.rpc("venue_dashboard"),
    ...venues.map((v) => supabase.rpc("manager_venue_summary", { p_venue: v.id })),
  ]);
  const { data: rows, error } = dashRes;
  const opsByVenue = new Map(
    venues.map((v, i) => {
      const r = opsResults[i];
      return [
        v.id,
        !r?.error && r?.data && typeof r.data === "object"
          ? (r.data as {
              today_confirmed: number;
              upcoming_confirmed: number;
              pending_legacy: number;
              estimated_revenue_pkr: number;
              open_slots_today: number;
            })
          : null,
      ];
    }),
  );
  const data: Summary[] = Array.isArray(rows) ? rows : [];
  const summaries = new Map(data.map(row => [row.venue_id, row]));
  const day = data[0]?.play_date ?? today();
  const date = new Date(day).toLocaleDateString("en-GB", { dateStyle: "full", timeZone: "Asia/Karachi" });

  return (
    <Dashboard manager heading="My venues" subtitle={date + " · Karachi time"}>
      {denied && <p role="alert">You don’t have access to that calendar.</p>}
      {invalid && <p role="alert">Choose a valid calendar date.</p>}
      <ul className="grid gap-5 md:grid-cols-2">
        {venues.map(venue => {
          const row = summaries.get(venue.id);
          const ops = opsByVenue.get(venue.id);
          return (
            <li data-reveal key={venue.id} className={panel + " flex min-w-0 flex-col gap-5"}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 break-words">
                  <h2 className="text-xl font-bold tracking-tight">{venue.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{venue.area}</p>
                </div>
                {row && <span className={"rounded-full px-3 py-1.5 text-sm font-bold " +
                  (row.pending ? "bg-amber-100 text-amber-950" : "bg-ice")}>
                  {row.pending} pending
                </span>}
              </div>
              {error || !row ? <LoadError label="venue summary" href="/manager" /> : (
                <div>
                  <h3 className="text-sm font-bold">Today · 30-minute slots</h3>
                  <dl className="mt-3 grid grid-cols-3 gap-2">
                    {([["Open", row.open_blocks], ["Reserved", row.reserved], ["Blocked", row.blocked]] as const)
                      .map(([label, count]) => (
                        <div key={label} className="flex flex-col-reverse rounded-xl bg-ice px-1 py-3 text-center">
                          <dt className="text-xs text-slate-600">{label}</dt>
                          <dd className="text-2xl font-bold tabular-nums">{count}</dd>
                        </div>
                      ))}
                  </dl>
                  {!row.open_blocks && !row.reserved && !row.blocked &&
                    <p className="mt-3 text-sm text-slate-600">No slots published today. Open the calendar to add time.</p>}
                  {ops && (
                    <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-navy/10 pt-3">
                      <div className="rounded-xl bg-ice px-2 py-2.5 text-center">
                        <dd className="text-lg font-bold tabular-nums text-navy">{ops.today_confirmed}</dd>
                        <dt className="text-[11px] text-slate-600">Today confirmed</dt>
                      </div>
                      <div className="rounded-xl bg-ice px-2 py-2.5 text-center">
                        <dd className="text-lg font-bold tabular-nums text-navy">{ops.upcoming_confirmed}</dd>
                        <dt className="text-[11px] text-slate-600">Upcoming</dt>
                      </div>
                      <div className="rounded-xl bg-ice px-2 py-2.5 text-center">
                        <dd className="text-sm font-bold tabular-nums text-navy">
                          PKR {Number(ops.estimated_revenue_pkr).toLocaleString("en-US")}
                        </dd>
                        <dt className="text-[11px] text-slate-600">Est. month rev.*</dt>
                      </div>
                    </dl>
                  )}
                </div>
              )}
              <div className="mt-auto grid grid-cols-2 gap-2 text-center text-sm font-bold">
                <Link href={queueUrl(venue.id)} prefetch={false}
                  className="rounded-full bg-navy px-2 py-3 text-white hover:bg-slate-700">Requests</Link>
                <Link href={calendarUrl(venue.id, day)} prefetch={false}
                  className={primary + " !px-2"}>Open calendar</Link>
              </div>
            </li>
          );
        })}
      </ul>
      <NotificationsCard />
    </Dashboard>
  );
}
