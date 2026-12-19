import Link from "next/link";
import { dayOffset, today } from "../lib/availability/time";
import { browseUrl } from "../lib/availability/proximity";
import { calendarUrl } from "../lib/availability/manager";

export const panel = "rounded-2xl border border-navy/12 bg-white p-5 sm:p-6";
export const field = "mt-1.5 block min-h-11 w-full min-w-0 rounded-lg border border-navy/20 bg-white px-3 py-2 text-base font-normal";
export const primary = "min-h-11 rounded-lg bg-volt px-5 py-3 font-extrabold text-obsidian hover:bg-volt/90";

type DayProps = { date: string; venue?: string; court?: string };
const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const longDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });
export const findUrl = (day: string) => "/find?date=" + day;

export function CalendarHeader({ date, venue, court, title, filters }: DayProps & { title: string; filters?: { sports: string[]; areas: string[]; sport: string; area: string } }) {
  const now = today();
  const first = date >= now && date <= dayOffset(now, 6) ? now : date;
  // Keep all seven links within the supported four-digit year range.
  const start = first > "9999-12-25" ? "9999-12-25" : first;
  return (
    <>
      <nav className="flex items-center justify-between gap-2 py-5 text-sm font-bold">
        <Link href="/" className="brand inline-flex items-center" aria-label="PlaySlot home">
          <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
            <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
            <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
          </svg>
          PlaySlot
        </Link>
        {venue ? (
          <div className="flex gap-4">
            <Link className="hover:underline" href="/manager">My venues</Link>
            <Link className="hover:underline" prefetch={false} href={findUrl(date)}>Player view</Link>
          </div>
        ) : (
          <div className="flex items-center gap-3 sm:gap-5">
            <Link href="/ask" prefetch={false} className="inline-flex items-center gap-1 rounded-full bg-lime px-3 py-3 hover:bg-[#a9d943]">
              <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
                <path d="M8 3Q9 10 16 11Q9 12 8 19Q7 12 0 11Q7 10 8 3M16 0Q16 4 20 4Q16 5 16 9Q15 5 12 4Q15 4 16 0" />
              </svg>
              Ask PlaySlot
            </Link>
            <Link href="/account" prefetch={false} className="hover:underline">Account</Link>
          </div>
        )}
      </nav>
      <section className="flood-reveal mb-5 rounded-2xl border border-titanium/20 bg-obsidian p-4 text-glacier sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-volt">
              <span className="h-2 w-2 rounded-full bg-volt" aria-hidden="true" />
              {venue ? "Venue calendar" : "Court availability"}
            </p>
            <h1 className="mb-2 mt-2 break-words font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">{title}</h1>
            <p className="text-sm text-titanium">{longDay.format(new Date(date))} · Asia/Karachi (PKT)</p>
          </div>
          <form method="get" className={filters ? "grid w-full items-end gap-2 sm:grid-cols-4" : "flex w-full gap-2 sm:w-auto"}>
            {venue && <input type="hidden" name="venue" value={venue} />}
            {court && <input type="hidden" name="court" value={court} />}
            {filters && <>
              <label className="text-sm font-bold">Sport<select name="sport" defaultValue={filters.sport} className="mt-1 min-h-11 w-full rounded-xl bg-white px-2 text-navy"><option value="">All sports</option>{filters.sports.map(s => <option key={s}>{s}</option>)}</select></label>
              <label className="text-sm font-bold">Area<select name="area" defaultValue={filters.area} className="mt-1 min-h-11 w-full rounded-xl bg-white px-2 text-navy"><option value="">All areas</option>{filters.areas.map(a => <option key={a}>{a}</option>)}</select></label>
            </>}
            <label className="min-w-0 text-sm font-bold"><span className={filters ? "block mb-1" : "sr-only"}>Date</span><input key={date} id="find-day" data-find type="date" name="date" aria-label="Calendar date" required defaultValue={date}
              min={now} max="9999-12-31" className="min-h-11 min-w-0 w-full flex-1 rounded-xl bg-white px-3 text-navy" /></label>
            <button className={primary}>View</button>
          </form>
        </div>
        <nav aria-label="Choose a day" className="mt-5 grid grid-cols-7 gap-1 sm:gap-2">
          {Array.from({ length: 7 }, (_, i) => {
            const day = dayOffset(start, i);
            const selected = day === date;
            return (
              <Link key={day} href={venue ? calendarUrl(venue, day, court) : browseUrl("/find", { date: day, sport: filters?.sport, area: filters?.area })}
                prefetch={false} aria-current={selected ? "date" : undefined} aria-label={longDay.format(new Date(day))}
                className={"rounded-xl py-2 text-center " + (selected ? "bg-lime text-navy" : "bg-white/10 hover:bg-white/20")}>
                <span className="block text-[11px] sm:text-sm">{weekday.format(new Date(day))}</span>
                <span className="block text-lg font-bold">{day.slice(-2)}</span>
              </Link>
            );
          })}
        </nav>
      </section>
    </>
  );
}
