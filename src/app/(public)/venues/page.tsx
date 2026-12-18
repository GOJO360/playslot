import Link from "next/link";
import PageEffects from "../../../components/page-effects";
import { directory } from "../../../lib/availability/directory";
import { browseUrl, sameSport, sports as allSports } from "../../../lib/availability/proximity";
import { DirectoryCards } from "../../../components/directory";
import { catalogue, type Listing } from "../../../lib/availability/browse";
import { clock, price, today, validDay, dayOffset } from "../../../lib/availability/time";
import { durations, requestUrl } from "../../../lib/bookings/links";

export const metadata = { title: "Browse venues | PlaySlot" };
type Filters = { sport?: string; area?: string; date?: string; venue?: string };
const field = "mt-1 block min-h-12 w-full min-w-0 rounded-xl border border-navy/20 bg-white px-3 text-base font-normal text-navy";
const button = "rounded-xl bg-lime px-5 py-3 font-bold text-navy hover:bg-[#a9d943]";
const unique = (items: string[]) => Array.from(new Set(items)).sort();
const longDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });

function browse(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return "/venues?" + params;
}

function CourtArt({ sport }: { sport: string }) {
  const color = ({ Padel: "#18549c", Futsal: "#166658", Badminton: "#60449e",
    "Table tennis": "#ae462b" } as Record<string, string>)[sport] ?? "#214363";
  return (
    <svg className="h-32 w-full" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="360" height="130" fill={color} />
      <g transform="rotate(-18 190 60)" fill="none" stroke="white" strokeWidth="2" opacity=".65">
        <path d="M25 -21H365V154H25Z M195 -21V154 M25 0H365 M25 132H365" />
        {sport === "Futsal" ? <><circle cx="195" cy="66" r="42" /><path d="M25 12a54 54 0 0 1 0 108M365 12a54 54 0 0 0 0 108" /></>
          : <path d="M90 -21V154 M300 -21V154 M90 66H300 M195 -21V154" />}
      </g>
      <ellipse cx="269" cy="100" rx="27" ry="7" fill="#101B2D" opacity=".4" />
      {sport === "Badminton" ? (
        <g transform="translate(263 61) rotate(32)">
          <path d="M-26 -27Q0 -38 26 -27L10 14H-10Z" fill="white" />
          <path d="M-16 -30L-5 14 M0 -32V14 M16 -30L5 14" fill="none" stroke={color} strokeWidth="2" />
          <path d="M-11 13H11V21a11 11 0 0 1-22 0Z" fill="#BCEB52" />
        </g>
      ) : sport === "Futsal" ? (
        <g transform="translate(262 60) rotate(14)">
          <circle r="29" fill="white" />
          <path fill="#101B2D" d="M0 -11L11 -3L7 10H-7L-11 -3Z M-8 -28L0 -21L8 -28Z M-28 -8L-21 -5L-23 12L-29 4Z M28 -8L21 -5L23 12L29 4Z M-20 21L-11 20L-7 28Z M20 21L11 20L7 28Z" />
        </g>
      ) : (
        <>
          <circle cx="262" cy="62" r="23" fill={sport === "Table tennis" ? "white" : "#BCEB52"} />
          <path d="M243 49q25 1 30 33" stroke="white" strokeWidth="3" fill="none" />
        </>
      )}
    </svg>
  );
}

function VenueCard({ courts, href }: { courts: Listing[]; href: string }) {
  const first = courts[0];
  const starts = unique(courts.flatMap(c => c.starts.map(s => clock(s.starts_at))));
  return (
    <li data-reveal="">
      <Link className="group block h-full overflow-hidden rounded-3xl border border-navy/10 bg-white hover:border-navy/50" href={href} prefetch={false}>
        <CourtArt sport={first.sport} />
        <div className="p-5">
          <p className="text-sm font-bold text-slate-600">{first.area} · {unique(courts.map(c => c.sport)).join(" / ")}</p>
          <h2 className="mt-1 break-words text-xl font-bold tracking-tight">{first.venue_name}</h2>
          <p className="mt-3 text-sm">From <strong>{price(Math.min(...courts.map(c => c.price_pkr)))}</strong> / 30 min</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm tabular-nums">
            {starts.slice(0, 3).map(s => <span key={s} className="rounded-lg bg-ice px-2 py-1">{s}</span>)}
            {starts.length > 3 && <span>+{starts.length - 3}</span>}
          </div>
          <p className="mt-4 border-t pt-3 text-sm font-bold group-hover:underline">View courts & times <span aria-hidden="true">→</span></p>
        </div>
      </Link>
    </li>
  );
}

function Court({ court, date }: { court: Listing; date: string }) {
  return (
    <section className="rounded-3xl border border-navy/10 bg-white p-5 sm:p-7">
      <p className="text-sm font-bold text-slate-600">{court.sport} · {price(court.price_pkr)} / 30 min</p>
      <h2 className="mt-1 break-words text-2xl font-bold">{court.court_name}</h2>
      <p className="my-3 text-sm text-slate-600">Choose a duration to review your request. Prices are totals.</p>
      <ul className="divide-y">
        {court.starts.map(s => (
          <li key={s.slot_ref} className="flex flex-wrap items-center gap-2 py-3">
            <h3 className="w-full font-bold tabular-nums sm:w-20">{clock(s.starts_at)}</h3>
            <div className="grid w-full grid-cols-3 gap-1.5 sm:flex-1">
              {durations.filter(n => n <= s.max_minutes).map(n => (
                <Link key={n} prefetch={false} href={requestUrl(date, s.slot_ref, n)}
                  aria-label={court.court_name + " at " + clock(s.starts_at) + ", " + n + " min, " + price(court.price_pkr * n / 30)}
                  className="rounded-xl border border-navy/15 bg-ice px-1 py-2 text-center text-xs hover:bg-lime focus-visible:bg-lime">
                  <strong className="block text-sm">{n} min</strong>{price(court.price_pkr * n / 30)}
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function Venues({ searchParams }: { searchParams: Promise<Filters> }) {
  const params = await searchParams;
  const now = today();
  const date = validDay(params.date) && params.date >= now ? params.date : dayOffset(now, 1);
  const [listings, directoryRows] = await Promise.all([catalogue(date), directory()]);
  const all = listings ?? [];
  const sports = unique([...allSports, ...all.filter(c => !params.venue || c.listing_ref === params.venue).map(c => c.sport)]);
  const areas = unique([...all.map(c => c.area), ...(directoryRows ?? []).map(v => v.area)]);
  const sport = typeof params.sport === "string" ? params.sport : "";
  const area = typeof params.area === "string" ? params.area : "";
  const venue = typeof params.venue === "string" ? params.venue : "";
  const selected = all.find(c => c.listing_ref === venue);
  const filters = { date, sport, area };
  const available = all.filter(c => c.starts.length && (!sport || sameSport(c.sport, sport)) &&
    (!area || c.area === area) && (!venue || c.listing_ref === venue));
  const groups = new Map<string, Listing[]>();
  for (const c of available) {
    const courts = groups.get(c.listing_ref) ?? [];
    courts.push(c);
    groups.set(c.listing_ref, courts);
  }
  return (
    <main className="mx-auto max-w-6xl px-4 pb-24 text-navy sm:px-8">
      <nav className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm font-bold">
        <Link href="/" className="brand inline-flex items-center"><svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
            <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
            <path fill="#BCEB52" d="M16 9l14 7-14 8z" />
          </svg>PlaySlot</Link>
        <div className="flex items-center gap-3 sm:gap-6">
          <Link href="/ask" className="rounded-full bg-lime px-3 py-2">Ask PlaySlot</Link>
          <Link href="/account">Account</Link>
        </div>
      </nav>
      {venue && <Link className="mb-4 inline-block font-bold underline" href={browse(filters)}>← All venues</Link>}
      <section className="rounded-3xl bg-navy p-5 text-white sm:p-8">
        <p className="eyebrow font-bold uppercase text-lime">{selected?.area ?? "Indoor sports"}</p>
        <h1 className="my-3 break-words text-4xl font-bold sm:text-5xl">{venue ? selected?.venue_name ?? "Venue availability" : "Browse venues"}</h1>
        <form key={browse({ ...filters, venue })} action="/venues" className={"mt-5 grid items-end gap-3 text-sm font-bold sm:grid-cols-2 " + (venue ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
          {venue && <input type="hidden" name="venue" value={venue} />}
          {([["sport", "Sport", sports, sport], ["area", "Area", areas, area]] as const).map(([name, label, items, value]) =>
            venue && name === "area" ? <input key={name} type="hidden" name={name} value={value} /> :
              <label key={name}>{label}
                <select className={field} name={name} defaultValue={value}>
                  <option value="">All {label.toLowerCase()}s</option>
                  {unique([...items, ...(value ? [value] : [])]).map(x => <option key={x}>{x}</option>)}
                </select>
              </label>)}
          <label className="min-w-0">Date
            <input name="date" type="date" required min={now} defaultValue={date} className={field} />
          </label>
          <button className={button + " min-h-12"}>{venue ? "Show times" : "Show venues"}</button>
        </form>
      </section>
      <div className="my-5 flex flex-wrap items-center justify-between gap-3 text-sm">
        <p><strong>{longDay.format(new Date(date))}</strong> · Karachi time</p>
        <Link data-find href={browseUrl("/find", filters)} className="font-bold underline underline-offset-4">Find by time</Link>
      </div>
      <p className="mb-3 text-sm font-bold">Demo venues show simulated prices and times. <Link href="/list-venue" className="underline">List your venue</Link></p>
      {!listings ? <p role="alert">Couldn’t load venues. <a className="underline" href={browse({ ...filters, venue })}>Try again</a></p>
        : !available.length ? <p className="rounded-2xl bg-white p-5">No open courts for this selection. Try another date or <Link className="underline" href={browse({ date })}>clear filters</Link>.</p>
        : venue ? <div className="space-y-4">{available.map(c => <Court key={c.court_name} court={c} date={date} />)}</div>
        : <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from(groups, ([ref, courts]) =>
          <VenueCard key={ref} courts={courts} href={browse({ ...filters, venue: ref })} />)}</ul>}
      {!venue && <DirectoryCards venues={directoryRows} sport={sport} area={area} />}
      <PageEffects key={browse({ ...filters, venue })} findHref={browseUrl("/find", filters)} />
    </main>
  );
}
