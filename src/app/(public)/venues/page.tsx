import Link from "next/link";
import MobileNav from "../../../components/mobile-nav";
import PageEffects from "../../../components/page-effects";
import { directory } from "../../../lib/availability/directory";
import { browseUrl, sameSport, sports as allSports } from "../../../lib/availability/proximity";
import ArenaBooking from "../../../components/booking/arena-booking";
import { DirectoryCards } from "../../../components/directory";
import { VenueCompareBar } from "../../../components/venue-compare";
import FavoriteHeart from "../../../components/favorite-heart";
import { toggleFavoriteAction } from "../../../lib/bookings/favorites";
import { catalogue, type Listing } from "../../../lib/availability/browse";
import { clock, price, today, validDay, dayOffset } from "../../../lib/availability/time";

export const metadata = {
  title: "Browse venues | PlaySlot",
  description: "Filter Lahore indoor sports venues by sport, neighbourhood, price, and Karachi date.",
};

type Filters = { sport?: string; area?: string; date?: string; venue?: string; q?: string; sort?: string; maxPrice?: string };
const field = "mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-navy/20 bg-white px-3 text-sm font-medium text-navy";
const button = "rounded-xl bg-lime px-5 py-3 text-sm font-bold text-navy hover:bg-[#a9d943]";
const unique = (items: string[]) => Array.from(new Set(items)).sort();
const longDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" });

function browse(filters: Filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return "/venues?" + params;
}

function CourtArt({ sport }: { sport: string }) {
  const color = ({
    Padel: "#18549c",
    Futsal: "#166658",
    Badminton: "#60449e",
    "Table tennis": "#ae462b",
    "Indoor Cricket": "#0f766e",
  } as Record<string, string>)[sport] ?? "#214363";
  return (
    <svg className="h-32 w-full" viewBox="0 0 360 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="360" height="130" fill={color} />
      <g transform="rotate(-18 190 60)" fill="none" stroke="white" strokeWidth="2" opacity=".65">
        <path d="M25 -21H365V154H25Z M195 -21V154 M25 0H365 M25 132H365" />
        {sport === "Futsal" ? (
          <>
            <circle cx="195" cy="66" r="42" />
            <path d="M25 12a54 54 0 0 1 0 108M365 12a54 54 0 0 0 0 108" />
          </>
        ) : (
          <path d="M90 -21V154 M300 -21V154 M90 66H300 M195 -21V154" />
        )}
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
  const starts = unique(courts.flatMap((c) => c.starts.map((s) => clock(s.starts_at))));
  const minPrice = Math.min(...courts.map((c) => c.price_pkr));
  return (
    <li data-reveal="" className="relative">
      <div className="absolute right-3 top-3 z-10">
        <FavoriteHeart venueId={first.listing_ref} venueName={first.venue_name} onToggle={toggleFavoriteAction} />
      </div>
      <Link
        className="group flex h-full flex-col justify-between overflow-hidden rounded-3xl border border-navy/10 bg-white transition-colors hover:border-navy/50 motion-reduce:transition-none"
        href={href}
        prefetch={false}
      >
        <div>
          <CourtArt sport={first.sport} />
          <div className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-600">
                {first.area} · {unique(courts.map((c) => c.sport)).join(" / ")}
              </p>
              <span className="rounded-full bg-volt/85 px-2.5 py-0.5 text-[11px] font-extrabold text-obsidian">
                Demo · Instant Booking
              </span>
            </div>
            <h2 className="mt-1.5 break-words font-display text-xl font-bold tracking-tight">{first.venue_name}</h2>
            <p className="mt-2.5 text-sm">
              From <strong className="tabular-nums">{price(minPrice)}</strong> / 30 min
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs font-semibold tabular-nums">
              {starts.slice(0, 4).map((s) => (
                <span key={s} className="rounded-lg bg-ice px-2.5 py-1 text-navy">
                  {s}
                </span>
              ))}
              {starts.length > 4 && <span className="text-slate-500">+{starts.length - 4} more</span>}
            </div>
          </div>
        </div>
        <p className="border-t border-navy/10 px-5 py-3.5 text-sm font-bold group-hover:underline">
          View courts &amp; book <span aria-hidden="true">→</span>
        </p>
      </Link>
    </li>
  );
}

export default async function Venues({ searchParams }: { searchParams: Promise<Filters> }) {
  const params = await searchParams;
  const now = today();
  const date = validDay(params.date) && params.date >= now ? params.date : dayOffset(now, 1);
  const [listings, directoryRows] = await Promise.all([catalogue(date), directory()]);
  const all = listings ?? [];
  const sports = unique([...allSports, ...all.filter((c) => !params.venue || c.listing_ref === params.venue).map((c) => c.sport)]);
  const areas = unique([...all.map((c) => c.area), ...(directoryRows ?? []).map((v) => v.area)]);
  const sport = typeof params.sport === "string" ? params.sport : "";
  const area = typeof params.area === "string" ? params.area : "";
  const venue = typeof params.venue === "string" ? params.venue : "";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const sort = typeof params.sort === "string" && ["price_asc", "price_desc", "name"].includes(params.sort) ? params.sort : "";
  const maxPriceNum = Number(params.maxPrice);
  const maxPrice = Number.isFinite(maxPriceNum) && maxPriceNum > 0 ? String(maxPriceNum) : "";

  const selected = all.find((c) => c.listing_ref === venue);
  const filters: Filters = { date, sport, area, q, sort, maxPrice };
  const qLower = q.toLowerCase();

  const available = all.filter(
    (c) =>
      c.starts.length &&
      (!sport || sameSport(c.sport, sport)) &&
      (!area || c.area === area) &&
      (!venue || c.listing_ref === venue) &&
      (!maxPrice || c.price_pkr <= Number(maxPrice)) &&
      (!qLower ||
        c.venue_name.toLowerCase().includes(qLower) ||
        c.area.toLowerCase().includes(qLower) ||
        c.sport.toLowerCase().includes(qLower)),
  );

  const groupsMap = new Map<string, Listing[]>();
  for (const c of available) {
    const courts = groupsMap.get(c.listing_ref) ?? [];
    courts.push(c);
    groupsMap.set(c.listing_ref, courts);
  }

  const grouped = Array.from(groupsMap.entries());
  if (sort === "price_asc") {
    grouped.sort((a, b) => Math.min(...a[1].map((c) => c.price_pkr)) - Math.min(...b[1].map((c) => c.price_pkr)));
  } else if (sort === "price_desc") {
    grouped.sort((a, b) => Math.min(...b[1].map((c) => c.price_pkr)) - Math.min(...a[1].map((c) => c.price_pkr)));
  } else if (sort === "name") {
    grouped.sort((a, b) => a[1][0].venue_name.localeCompare(b[1][0].venue_name));
  }

  const hasActiveFilters = Boolean(sport || area || q || maxPrice || sort);
  const activeFilterCount = [sport, area, q, maxPrice, sort].filter(Boolean).length;

  if (venue) {
    const venueCourts = all.filter((c) => c.listing_ref === venue && c.starts.length > 0);
    const dateBaseHref = browse({ sport, area, q, sort, maxPrice, venue });
    return (
      <div className="min-h-screen bg-ice pb-28 text-navy md:pb-16">
        <main className="mx-auto max-w-6xl px-4 sm:px-8">
          <nav className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm font-bold">
            <Link href="/" className="brand inline-flex items-center font-display">
              <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
                <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
                <path fill="#BCEB52" d="M16 9l14 7-14 8z" />
              </svg>
              PlaySlot
            </Link>
            <div className="flex items-center gap-3 sm:gap-6">
              <Link href="/ask" prefetch={false} className="rounded-full bg-lime px-4 py-2 text-navy hover:bg-[#a9d943]">
                Ask PlaySlot
              </Link>
              <Link href="/account" prefetch={false} className="hover:underline">
                Account
              </Link>
            </div>
          </nav>

          {!venue && grouped.length > 0 && (
          <div className="mb-5">
            <VenueCompareBar
              items={grouped.map(([ref, courts]) => ({
                id: ref,
                name: courts[0].venue_name,
                area: courts[0].area,
                sports: unique(courts.map((c) => c.sport)).join(" / "),
                priceLabel: `From ${price(Math.min(...courts.map((c) => c.price_pkr)))} / 30m`,
                kind: "Demo",
                href: browse({ ...filters, venue: ref }),
              }))}
            />
          </div>
        )}

        {!listings ? (
            <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-950">
              Couldn&apos;t load venue availability.{" "}
              <a className="underline" href={browse({ ...filters, venue })}>
                Try again
              </a>
            </p>
          ) : (
            <ArenaBooking
              key={`${venue}-${date}`}
              venueName={selected?.venue_name ?? "Venue availability"}
              area={selected?.area ?? "Lahore"}
              courts={venueCourts}
              date={date}
              todayStr={now}
              backHref={browse(filters)}
              dateBaseHref={dateBaseHref}
            />
          )}
        </main>
        <MobileNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ice pb-28 text-navy md:pb-16">
      <main className="mx-auto max-w-6xl px-4 sm:px-8">
        <nav className="flex flex-wrap items-center justify-between gap-3 py-5 text-sm font-bold">
          <Link href="/" className="brand inline-flex items-center font-display">
            <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
              <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
              <path fill="#BCEB52" d="M16 9l14 7-14 8z" />
            </svg>
            PlaySlot
          </Link>
          <div className="flex items-center gap-3 sm:gap-6">
            <Link href="/ask" prefetch={false} className="rounded-full bg-lime px-4 py-2 text-navy hover:bg-[#a9d943]">
              Ask PlaySlot
            </Link>
            <Link href="/account" prefetch={false} className="hover:underline">
              Account
            </Link>
          </div>
        </nav>

        {venue && (
          <Link className="mb-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4" href={browse(filters)}>
            ← All venues
          </Link>
        )}

        <section className="rounded-3xl bg-navy p-5 text-white sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime">
                {selected?.area ?? "Lahore indoor sports"}
              </p>
              <h1 className="my-1.5 break-words font-display text-3xl font-bold sm:text-5xl">
                {venue ? selected?.venue_name ?? "Venue availability" : "Browse venues"}
              </h1>
            </div>
            {hasActiveFilters && (
              <span className="rounded-full bg-lime/20 px-3 py-1 text-xs font-bold text-lime">
                {activeFilterCount} active {activeFilterCount === 1 ? "filter" : "filters"}
              </span>
            )}
          </div>

          <details open={hasActiveFilters} className="group mt-4 md:hidden">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white">
              <span>{hasActiveFilters ? `Filters & sort (${activeFilterCount} active)` : "Search, filter & sort venues"}</span>
              <span className="text-lime group-open:rotate-180 transition-transform" aria-hidden="true">▾</span>
            </summary>
            <form
              key={"m-" + browse({ ...filters, venue })}
              action="/venues"
              className="mt-3 grid gap-3 text-xs font-bold uppercase tracking-wider text-slate-200"
            >
              {venue && <input type="hidden" name="venue" value={venue} />}
              <label>
                Search
                <input type="search" name="q" defaultValue={q} placeholder="Venue name or neighbourhood…" className={field} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Sport
                  <select className={field} name="sport" defaultValue={sport}>
                    <option value="">All sports</option>
                    {unique([...sports, ...(sport ? [sport] : [])]).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {venue ? (
                  <input type="hidden" name="area" value={area} />
                ) : (
                  <label>
                    Area
                    <select className={field} name="area" defaultValue={area}>
                      <option value="">All areas</option>
                      {unique([...areas, ...(area ? [area] : [])]).map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Date
                  <input name="date" type="date" required min={now} defaultValue={date} className={field} />
                </label>
                {!venue && (
                  <label>
                    Max price
                    <select className={field} name="maxPrice" defaultValue={maxPrice}>
                      <option value="">Any price</option>
                      <option value="1000">≤ PKR 1,000</option>
                      <option value="1500">≤ PKR 1,500</option>
                      <option value="2500">≤ PKR 2,500</option>
                    </select>
                  </label>
                )}
              </div>
              {!venue && (
                <label>
                  Sort demo venues
                  <select className={field} name="sort" defaultValue={sort}>
                    <option value="">Recommended</option>
                    <option value="price_asc">Price: Low to high</option>
                    <option value="price_desc">Price: High to low</option>
                    <option value="name">Name: A–Z</option>
                  </select>
                </label>
              )}
              <button className={button + " min-h-11"}>{venue ? "Show times" : "Apply filters"}</button>
            </form>
          </details>

          <form
            key={browse({ ...filters, venue })}
            action="/venues"
            className="mt-5 hidden items-end gap-3 text-xs font-bold uppercase tracking-wider text-slate-200 md:grid md:grid-cols-3 lg:grid-cols-6"
          >
            {venue && <input type="hidden" name="venue" value={venue} />}
            <label className="lg:col-span-2">
              Search
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Venue name or neighbourhood…"
                className={field}
              />
            </label>
            <label>
              Sport
              <select className={field} name="sport" defaultValue={sport}>
                <option value="">All sports</option>
                {unique([...sports, ...(sport ? [sport] : [])]).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {venue ? (
              <input type="hidden" name="area" value={area} />
            ) : (
              <label>
                Area
                <select className={field} name="area" defaultValue={area}>
                  <option value="">All areas</option>
                  {unique([...areas, ...(area ? [area] : [])]).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Date
              <input name="date" type="date" required min={now} defaultValue={date} className={field} />
            </label>
            <button className={button + " min-h-11"}>{venue ? "Show times" : "Show venues"}</button>

            {!venue && (
              <>
                <label className="lg:col-span-2">
                  Max price / 30 min
                  <select className={field} name="maxPrice" defaultValue={maxPrice}>
                    <option value="">Any price</option>
                    <option value="1000">Up to PKR 1,000</option>
                    <option value="1500">Up to PKR 1,500</option>
                    <option value="2500">Up to PKR 2,500</option>
                  </select>
                </label>
                <label className="lg:col-span-2">
                  Sort demo venues
                  <select className={field} name="sort" defaultValue={sort}>
                    <option value="">Recommended</option>
                    <option value="price_asc">Price: Low to high</option>
                    <option value="price_desc">Price: High to low</option>
                    <option value="name">Name: A–Z</option>
                  </select>
                </label>
              </>
            )}
          </form>
        </section>

        <div className="my-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <p>
              <strong>{longDay.format(new Date(date))}</strong> · Karachi time
            </p>
            {hasActiveFilters && !venue && (
              <Link
                href={browse({ date })}
                className="rounded-full border border-navy/20 bg-white px-3 py-1 text-xs font-bold text-navy hover:border-navy"
              >
                Clear filters ×
              </Link>
            )}
          </div>
          <Link data-find href={browseUrl("/find", { date, sport, area })} className="font-bold underline underline-offset-4">
            Find by time →
          </Link>
        </div>

        <p className="mb-4 text-sm font-semibold text-slate-700">
          Demo venues ({grouped.length}) show simulated prices and bookable times.{" "}
          <Link href="/list-venue" prefetch={false} className="font-bold text-navy underline underline-offset-4">
            List your venue
          </Link>
        </p>

        {!venue && grouped.length > 0 && (
          <div className="mb-5">
            <VenueCompareBar
              items={grouped.map(([ref, courts]) => ({
                id: ref,
                name: courts[0].venue_name,
                area: courts[0].area,
                sports: unique(courts.map((c) => c.sport)).join(" / "),
                priceLabel: `From ${price(Math.min(...courts.map((c) => c.price_pkr)))} / 30m`,
                kind: "Demo",
                href: browse({ ...filters, venue: ref }),
              }))}
            />
          </div>
        )}

        {!listings ? (
          <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm font-semibold text-rose-950">
            Couldn&apos;t load venues.{" "}
            <a className="underline" href={browse({ ...filters, venue })}>
              Try again
            </a>
          </p>
        ) : !grouped.length ? (
          <div className="rounded-2xl border border-navy/10 bg-white p-6 text-sm">
            <p className="font-bold">No bookable demo courts match this filter.</p>
            <p className="mt-1 text-slate-600">
              Try another date, raise the max price, or{" "}
              <Link className="font-bold text-navy underline" href={browse({ date })}>
                clear all filters
              </Link>
              . Real Lahore directory venues are listed below.
            </p>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {grouped.map(([ref, courts]) => (
              <VenueCard key={ref} courts={courts} href={browse({ ...filters, venue: ref })} />
            ))}
          </ul>
        )}

        {!venue && <DirectoryCards venues={directoryRows} sport={sport} area={area} query={q} />}
        <PageEffects key={browse({ ...filters, venue })} findHref={browseUrl("/find", { date, sport, area })} />
      </main>
      <MobileNav />
    </div>
  );
}
