import Image from "next/image";
import Link from "next/link";
import MobileNav from "../../components/mobile-nav";
import { directory } from "../../lib/availability/directory";
import { sports as allSports } from "../../lib/availability/proximity";
import { dayOffset, today } from "../../lib/availability/time";

const sportHighlights = [
  { name: "Padel", tag: "Doubles & glass courts", dot: "bg-[#18549c]" },
  { name: "Indoor Cricket", tag: "Covered turf pitches", dot: "bg-[#0f766e]" },
  { name: "Futsal", tag: "5v5 & 7v7 arenas", dot: "bg-[#166658]" },
  { name: "Badminton", tag: "Indoor wooden & mat", dot: "bg-[#60449e]" },
  { name: "Table tennis", tag: "Singles & doubles", dot: "bg-[#ae462b]" },
  { name: "Squash", tag: "Enclosed courts", dot: "bg-[#b45309]" },
  { name: "Basketball", tag: "Half & full court", dot: "bg-[#1d4ed8]" },
];

const steps = [
  {
    num: "01",
    title: "Browse or ask in plain language",
    text: "Filter Lahore indoor venues by sport, neighbourhood, and date—or message Ask PlaySlot in English, Urdu, or Roman Urdu with each friend's free window.",
  },
  {
    num: "02",
    title: "Compare full session totals",
    text: "See exact 30, 60, and 90-minute totals upfront on published demo calendars, with every overlapping window verified against live PostgreSQL inventory.",
  },
  {
    num: "03",
    title: "Request & get confirmed",
    text: "Send a booking request in one click. Assigned venue managers approve atomically so two teams can never double-book the same court block.",
  },
];

const faqs = [
  {
    q: "Which venues can be booked online right now?",
    a: "PlaySlot clearly separates its 21 real Lahore directory listings (informational addresses, sports, and Google Maps directions) from simulated demo calendars that demonstrate live slot publishing, pricing, and manager approval.",
  },
  {
    q: "How does Ask PlaySlot find a time for my whole team?",
    a: "Gemini extracts structured fields (sport, area, date, each teammate's window, duration, and total budget). Deterministic server code computes the exact shared interval in Karachi time and checks live published slots—never inventing courts or prices.",
  },
  {
    q: "Is my browser location stored when I check nearby venues?",
    a: "No. Location stays strictly inside your browser session to calculate approximate straight-line distances and is never sent to AI models or saved to your search history.",
  },
  {
    q: "How can I list my indoor sports venue?",
    a: "Sign in and submit your venue details on List your venue. A platform reviewer verifies business ownership independently before granting court calendar and booking access.",
  },
];

export default async function Home() {
  const now = today();
  const tomorrow = dayOffset(now, 1);
  const directoryRows = (await directory()) ?? [];

  // Count real Lahore directory venues per neighbourhood for authentic area exploration.
  const areaCounts = new Map<string, number>();
  for (const v of directoryRows) {
    areaCounts.set(v.area, (areaCounts.get(v.area) ?? 0) + 1);
  }
  const topAreas = Array.from(areaCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8);
  const allAreas = Array.from(new Set(["Gulberg", "DHA", ...directoryRows.map((v) => v.area)])).sort();

  return (
    <div className="min-h-screen bg-ice pb-20 text-navy md:pb-0">
      <div className="mx-auto w-[min(92%,1280px)]">
        {/* Top Navigation */}
        <header className="flex h-20 items-center justify-between gap-4">
          <Link href="/" className="brand inline-flex items-center font-display text-2xl font-bold tracking-tight" aria-label="PlaySlot home">
            <svg width="36" height="32" viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
              <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
              <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
            </svg>
            PlaySlot
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 text-sm font-semibold md:flex">
            <Link href="/venues" className="hover:underline underline-offset-4">Browse venues</Link>
            <Link href="/find" className="hover:underline underline-offset-4">Open slots</Link>
            <Link href="/ask" prefetch={false} className="hover:underline underline-offset-4">Ask PlaySlot AI</Link>
            <Link href="/list-venue" prefetch={false} className="hover:underline underline-offset-4">List your venue</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/ask"
              prefetch={false}
              className="hidden rounded-full border border-navy/15 bg-white px-4 py-2.5 text-sm font-bold text-navy hover:border-navy sm:inline-flex"
            >
              Ask AI
            </Link>
            <Link
              href="/account"
              prefetch={false}
              className="rounded-full bg-navy px-5 py-2.5 text-sm font-bold text-white hover:bg-navy/90"
            >
              Account
            </Link>
          </div>
        </header>

        <main className="space-y-12 pb-28 sm:space-y-16 md:pb-16">
          {/* HERO — Editorial Arena Photography + Integrated Marketplace Search */}
          <section
            id="home"
            aria-labelledby="headline"
            className="relative isolate overflow-hidden rounded-[28px] bg-navy text-white"
          >
            {/* Mobile-first unobstructed sports photography banner */}
            <div className="relative h-44 w-full sm:hidden">
              <Image
                src="/padel.webp"
                alt="Representative indoor padel arena, not a specific listed venue"
                fill
                priority
                fetchPriority="high"
                sizes="100vw"
                className="object-cover object-[70%_25%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#101B2D] via-[#101B2D]/20 to-transparent"
              />
            </div>

            {/* Desktop editorial full-bleed photography with directional left scrim leaving athlete bright */}
            <Image
              src="/padel.webp"
              alt="Representative indoor padel arena, not a specific listed venue"
              fill
              priority
              fetchPriority="high"
              sizes="(max-width: 768px) 100vw, 1280px"
              className="-z-20 hidden object-cover object-[80%_22%] sm:block"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 hidden sm:block"
              style={{
                background:
                  "linear-gradient(96deg, #101B2D 0%, rgba(16,27,45,0.96) 32%, rgba(25,40,62,0.70) 54%, rgba(16,27,45,0.12) 78%, rgba(16,27,45,0.04) 100%)",
              }}
            />
            {/* Concept A Midnight Floodlight — subtle geometric lime court markings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 360 220"
              fill="none"
              className="pointer-events-none absolute -right-6 bottom-0 -z-10 hidden h-full w-[42%] opacity-[0.18] sm:block"
            >
              <g stroke="#BCEB52" strokeWidth="1.5">
                <rect x="16" y="14" width="328" height="192" rx="8" />
                <line x1="180" y1="14" x2="180" y2="206" />
                <line x1="88" y1="14" x2="88" y2="206" />
                <line x1="272" y1="14" x2="272" y2="206" />
                <line x1="16" y1="110" x2="344" y2="110" />
                <circle cx="180" cy="110" r="32" />
              </g>
            </svg>

            <div className="px-5 pb-7 pt-3 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-navy/70 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-lime backdrop-blur-sm">
                  <span className="h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
                  Lahore indoor sports marketplace
                </p>

                <h1
                  id="headline"
                  className="mt-4 font-display text-4xl font-bold leading-[1.02] tracking-tight sm:mt-5 sm:text-6xl lg:text-[68px]"
                >
                  Your city. Your sport. <span className="text-lime">Your slot.</span>
                </h1>

                <p className="mt-3.5 max-w-lg text-base leading-relaxed text-slate-100 sm:mt-4 sm:text-lg">
                  Discover indoor sports venues across Lahore, compare open court prices, and get your whole team playing without endless calls.
                </p>
              </div>

            {/* Immediately visible, functional marketplace search bar */}
            <form
              action="/venues"
              className="mt-8 grid gap-3 rounded-2xl border border-white/15 bg-white p-3 text-navy shadow-2xl sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
            >
              <label className="block rounded-xl bg-ice px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Sport
                <select
                  name="sport"
                  defaultValue=""
                  className="mt-1 block w-full bg-transparent text-sm font-bold text-navy focus:outline-none"
                >
                  <option value="">All sports</option>
                  {allSports.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block rounded-xl bg-ice px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Lahore area
                <select
                  name="area"
                  defaultValue=""
                  className="mt-1 block w-full bg-transparent text-sm font-bold text-navy focus:outline-none"
                >
                  <option value="">All areas</option>
                  {allAreas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block rounded-xl bg-ice px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                Date (PKT)
                <input
                  type="date"
                  name="date"
                  min={now}
                  defaultValue={tomorrow}
                  className="mt-1 block w-full bg-transparent text-sm font-bold text-navy tabular-nums focus:outline-none"
                />
              </label>

              <button
                type="submit"
                className="min-h-14 rounded-xl bg-lime px-7 text-sm font-bold text-navy hover:bg-[#a9d943] motion-reduce:transition-none"
              >
                Search courts →
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <Link
                href="/ask"
                prefetch={false}
                className="inline-flex items-center gap-2 font-bold text-lime underline decoration-lime/50 underline-offset-4 hover:decoration-lime"
              >
                ✦ Try Ask PlaySlot AI (English, اردو &amp; Roman Urdu)
              </Link>
              <Link href="/find" className="font-semibold text-slate-200 underline underline-offset-4 hover:text-white">
                Compare open slots by time
              </Link>
              <span className="text-xs text-slate-300">Representative sports imagery; not a real venue photo.</span>
            </div>
            </div>
          </section>

          {/* BROWSE BY SPORT */}
          <section aria-labelledby="sports-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Instant sport discovery</p>
                <h2 id="sports-heading" className="mt-1 font-display text-3xl font-bold tracking-tight">
                  Browse by sport
                </h2>
              </div>
              <Link href="/venues" className="text-sm font-bold underline underline-offset-4">
                View all venues →
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
              {sportHighlights.map((s) => (
                <Link
                  key={s.name}
                  href={`/venues?sport=${encodeURIComponent(s.name)}&date=${tomorrow}`}
                  className="group rounded-2xl border border-navy/10 bg-white p-4 hover:border-navy motion-reduce:transition-none"
                >
                  <span className={`inline-block h-2.5 w-2.5 rounded-full ${s.dot}`} aria-hidden="true" />
                  <p className="mt-3 font-display text-base font-bold group-hover:underline">{s.name}</p>
                  <p className="mt-1 text-xs text-slate-600">{s.tag}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* AI TEAM SCHEDULING — Asymmetric Dark Editorial Split */}
          <section
            aria-labelledby="ai-heading"
            className="grid items-center gap-8 rounded-[28px] bg-navy p-7 text-white sm:p-10 lg:grid-cols-[1.1fr_0.9fr]"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-lime">Ask PlaySlot AI</p>
              <h2 id="ai-heading" className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Find the exact hour your whole team can make.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-300">
                Paste everyone&apos;s free times and total budget in English, Roman Urdu, or اردو. Gemini extracts the constraints while deterministic server code computes the overlap and checks real PostgreSQL availability—never inventing courts or prices.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/ask"
                  prefetch={false}
                  className="rounded-full bg-lime px-6 py-3.5 text-sm font-bold text-navy hover:bg-white"
                >
                  Open Ask PlaySlot →
                </Link>
                <span className="text-xs text-slate-300">Auto-translates replies · Privacy-safe history</span>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-white/15 bg-white/5 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-lime">Example team query (synthetic demo)</p>
              <p className="rounded-xl bg-white/10 p-3.5 text-sm leading-relaxed text-white">
                &ldquo;Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.&rdquo;
              </p>
              <div className="rounded-xl border border-lime/40 bg-white p-4 text-navy">
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="rounded-full bg-lime px-2.5 py-0.5">Shared window · 19:00–20:00 PKT</span>
                  <span className="tabular-nums">PKR 3,000 total</span>
                </div>
                <p className="mt-2 font-display text-base font-bold">Demo Padel Club (synthetic) · Court A</p>
                <p className="mt-1 text-xs text-slate-600">
                  Why this fits: 2 × PKR 1,500 consecutive 30-min blocks open within your team overlap and PKR 3,000 cap.
                </p>
              </div>
            </div>
          </section>

          {/* EXPLORE LAHORE BY AREA */}
          {topAreas.length > 0 && (
            <section aria-labelledby="areas-heading">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">
                    {directoryRows.length} verified Lahore directory locations
                  </p>
                  <h2 id="areas-heading" className="mt-1 font-display text-3xl font-bold tracking-tight">
                    Explore Lahore by area
                  </h2>
                </div>
                <Link href="/venues#directory-title" className="text-sm font-bold underline underline-offset-4">
                  Full Lahore directory →
                </Link>
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {topAreas.map(([area, count]) => (
                  <Link
                    key={area}
                    href={`/venues?area=${encodeURIComponent(area)}&date=${tomorrow}`}
                    className="flex items-center justify-between rounded-2xl border border-navy/10 bg-white px-5 py-4 hover:border-navy motion-reduce:transition-none"
                  >
                    <div>
                      <p className="font-display text-base font-bold">{area}</p>
                      <p className="text-xs text-slate-600">
                        {count} {count === 1 ? "listed venue" : "listed venues"}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-slate-500" aria-hidden="true">→</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* HOW IT WORKS */}
          <section id="how-it-works" aria-labelledby="guide-heading">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">Simple booking workflow</p>
            <h2 id="guide-heading" className="mt-1 font-display text-3xl font-bold tracking-tight">
              How PlaySlot works
            </h2>
            <ol className="mt-5 grid gap-4 md:grid-cols-3">
              {steps.map((s) => (
                <li key={s.num} className="rounded-2xl border border-navy/10 bg-white p-6">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-lime font-display text-sm font-bold text-navy">
                    {s.num}
                  </span>
                  <h3 className="mt-4 font-display text-xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.text}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* VENUE OWNER CTA */}
          <section className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] border border-navy/15 bg-white p-7 sm:p-10">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600">For Lahore venue operators</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Own an indoor sports venue?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Publish half-hour court blocks, set transparent PKR pricing, and approve player requests from one manager calendar—with operator verification protecting your venue name.
              </p>
            </div>
            <Link
              href="/list-venue"
              prefetch={false}
              className="rounded-full bg-navy px-6 py-3.5 text-sm font-bold text-lime hover:bg-navy/90"
            >
              List your venue →
            </Link>
          </section>

          {/* FAQ */}
          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Frequently asked questions
            </h2>
            <div className="mt-4 divide-y divide-navy/10 rounded-2xl border border-navy/10 bg-white">
              {faqs.map((item) => (
                <details key={item.q} className="group px-6 py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-bold">
                    {item.q}
                    <span className="text-slate-400 group-open:rotate-45 motion-reduce:transition-none" aria-hidden="true">+</span>
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
      </div>

      {/* Professional Footer */}
      <footer className="border-t border-navy/10 bg-navy text-slate-300">
        <div className="mx-auto grid w-[min(92%,1280px)] gap-8 py-12 text-sm md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="inline-flex items-center gap-2 font-display text-xl font-bold text-white">
              <svg width="28" height="24" viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
                <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
                <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
              </svg>
              PlaySlot
            </p>
            <p className="mt-3 max-w-md leading-relaxed text-slate-400">
              AI-powered indoor sports venue discovery and team slot scheduling for Lahore. All booking times follow Asia/Karachi (PKT).
            </p>
            <p className="mt-3 text-xs text-slate-400">
              Lahore directory entries are informational only; online booking requests apply exclusively to published demo calendars.
            </p>
          </div>
          <div>
            <p className="font-bold text-white">Discover</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/venues" className="hover:text-lime">Browse venues</Link></li>
              <li><Link href="/find" className="hover:text-lime">Find open slots</Link></li>
              <li><Link href="/ask" prefetch={false} className="hover:text-lime">Ask PlaySlot AI</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-white">Account &amp; Venues</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/account" prefetch={false} className="hover:text-lime">My account</Link></li>
              <li><Link href="/bookings" prefetch={false} className="hover:text-lime">My bookings</Link></li>
              <li><Link href="/list-venue" prefetch={false} className="hover:text-lime">List your venue</Link></li>
              <li><Link href="/manager" prefetch={false} className="hover:text-lime">Venue manager</Link></li>
            </ul>
          </div>
        </div>
      </footer>

      <MobileNav />
    </div>
  );
}
