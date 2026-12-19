import Image from "next/image";
import Link from "next/link";
import MobileNav from "../../components/mobile-nav";
import { directory } from "../../lib/availability/directory";
import { sports as allSports } from "../../lib/availability/proximity";
import { dayOffset, today } from "../../lib/availability/time";

const editorialSports = [
  {
    name: "Padel",
    tag: "Glass doubles courts",
    image: "/arena/hero-padel.jpg",
    alt: "Illustrative floodlit indoor padel arena",
  },
  {
    name: "Futsal",
    tag: "5v5 & 7v7 turf",
    image: "/arena/sport-futsal.jpg",
    alt: "Illustrative indoor futsal artificial turf pitch",
  },
  {
    name: "Indoor Cricket",
    tag: "Covered net pitches",
    image: "/arena/sport-cricket.jpg",
    alt: "Illustrative modern indoor cricket training lane",
  },
  {
    name: "Basketball",
    tag: "Dark maple half-court",
    image: "/arena/sport-basketball.jpg",
    alt: "Illustrative indoor basketball half-court",
  },
  {
    name: "Table tennis",
    tag: "Singles & doubles studios",
    image: "/arena/sport-table-tennis.jpg",
    alt: "Illustrative minimalist indoor table tennis studio",
  },
];

const steps = [
  {
    num: "01",
    title: "Browse or ask in plain language",
    text: "Filter Lahore indoor venues by sport, area, and date — or message Ask PlaySlot AI in English, Urdu, or Roman Urdu with each teammate’s free window.",
  },
  {
    num: "02",
    title: "Compare full session totals",
    text: "See exact 30, 60, and 90-minute PKR totals upfront inside Arena Booking, with every consecutive slot verified against live PostgreSQL inventory.",
  },
  {
    num: "03",
    title: "Request & get confirmed",
    text: "Send a booking request in one tap. Assigned venue managers approve atomically so two teams can never double-book the same court block.",
  },
];

const faqs = [
  {
    q: "Which venues can be booked online right now?",
    a: "PlaySlot clearly separates real Lahore directory listings (public addresses, sports, and Google Maps directions) from simulated demo calendars that demonstrate live slot publishing, pricing, and manager approval.",
  },
  {
    q: "How does Ask PlaySlot find a time for my whole team?",
    a: "Gemini extracts structured constraints (sport, area, date, each player’s free window, duration, and total budget). Deterministic server code computes the exact overlap in Karachi time and checks live published slots — never inventing courts or prices.",
  },
  {
    q: "Is my browser location stored when I check nearby venues?",
    a: "No. Location stays strictly inside your browser session to calculate approximate distances and is never sent to AI models or saved to your search history.",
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

  const areaCounts = new Map<string, number>();
  for (const v of directoryRows) {
    areaCounts.set(v.area, (areaCounts.get(v.area) ?? 0) + 1);
  }
  const topAreas = Array.from(areaCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8);
  const allAreas = Array.from(new Set(["Gulberg", "DHA", ...directoryRows.map((v) => v.area)])).sort();

  return (
    <div className="min-h-screen bg-obsidian pb-20 text-glacier md:pb-0">
      <div className="mx-auto w-[min(92%,1280px)]">
        {/* Top Navigation — Concept G After Hours Elite */}
        <header className="flex h-20 items-center justify-between gap-4 border-b border-titanium/15">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-display text-3xl font-extrabold uppercase tracking-wide text-glacier"
            aria-label="PlaySlot home"
          >
            <svg width="32" height="28" viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
              <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
              <path fill="#C6F432" d="m20 9 12 7-16 8z" />
            </svg>
            PlaySlot
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-7 text-sm font-semibold text-titanium md:flex">
            <Link href="/venues" className="hover:text-glacier">Browse venues</Link>
            <Link href="/find" className="hover:text-glacier">Find a slot</Link>
            <Link href="/ask" prefetch={false} className="hover:text-glacier">Ask PlaySlot AI</Link>
            <Link href="/list-venue" prefetch={false} className="hover:text-glacier">List your venue</Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/ask"
              prefetch={false}
              className="hidden rounded-lg border border-titanium/25 px-4 py-2 text-sm font-semibold text-glacier hover:border-volt hover:text-volt sm:inline-flex"
            >
              Ask AI
            </Link>
            <Link
              href="/account"
              prefetch={false}
              className="rounded-lg bg-volt px-5 py-2 text-sm font-extrabold text-obsidian hover:bg-volt/90"
            >
              Account
            </Link>
          </div>
        </header>

        <main className="space-y-14 pb-24 pt-6 sm:space-y-16 md:pb-16">
          {/* HERO — Concept G: 70% After Hours Floodlit Arena + 30% Arena Elite Precision Search Dock */}
          <section
            id="home"
            aria-labelledby="headline"
            className="flood-reveal relative isolate overflow-hidden rounded-2xl border border-titanium/20 bg-obsidian text-glacier"
          >
            <Image
              src="/arena/hero-padel.jpg"
              alt="Illustrative floodlit indoor glass padel arena, not a specific listed Lahore venue"
              fill
              priority
              fetchPriority="high"
              sizes="(max-width: 768px) 100vw, 1280px"
              className="hero-drift -z-20 object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10"
              style={{
                background:
                  "linear-gradient(100deg, rgba(9,14,21,0.95) 0%, rgba(9,14,21,0.80) 46%, rgba(9,14,21,0.22) 100%), linear-gradient(180deg, rgba(9,14,21,0.22) 0%, rgba(9,14,21,0.92) 100%)",
              }}
            />
            {/* Animated architectural court lines */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 200"
              fill="none"
              className="pointer-events-none absolute right-6 top-6 -z-10 hidden h-52 w-80 sm:block"
            >
              <g stroke="#C6F432" strokeWidth="1.4">
                <rect className="court-draw" x="10" y="10" width="300" height="180" rx="6" />
                <line className="court-draw" x1="160" y1="10" x2="160" y2="190" />
                <line className="court-draw" x1="80" y1="10" x2="80" y2="190" />
                <line className="court-draw" x1="240" y1="10" x2="240" y2="190" />
                <circle className="court-draw" cx="160" cy="100" r="28" />
              </g>
            </svg>

            <div className="px-5 pb-7 pt-24 sm:px-10 sm:pb-12 sm:pt-28 lg:px-14 lg:pt-32">
              <div className="max-w-2xl">
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-volt">
                  <span className="h-2 w-2 rounded-full bg-volt" aria-hidden="true" />
                  Lahore Indoor Sports · After Hours Elite
                </p>

                <h1
                  id="headline"
                  className="mt-3 font-display text-5xl font-extrabold uppercase leading-[0.93] tracking-tight sm:text-7xl lg:text-[82px]"
                >
                  Own the night. <span className="text-volt">Book the court.</span>
                </h1>

                <p className="mt-4 max-w-lg text-base leading-relaxed text-glacier/85 sm:text-lg">
                  Floodlit indoor arenas, exact consecutive PKR totals, and Ask PlaySlot AI in English, اردو &amp; Roman Urdu.
                </p>
              </div>

              {/* Concept F Precision Search Dock */}
              <form
                action="/venues"
                className="mt-8 grid gap-2.5 rounded-xl border border-titanium/20 bg-midnight/95 p-2.5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <label className="block rounded-lg border border-titanium/15 bg-obsidian px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-titanium">
                  Sport
                  <select
                    name="sport"
                    defaultValue=""
                    className="mt-1 block w-full bg-obsidian text-sm font-semibold text-glacier focus:outline-none"
                  >
                    <option value="">All sports</option>
                    {allSports.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>

                <label className="block rounded-lg border border-titanium/15 bg-obsidian px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-titanium">
                  Lahore area
                  <select
                    name="area"
                    defaultValue=""
                    className="mt-1 block w-full bg-obsidian text-sm font-semibold text-glacier focus:outline-none"
                  >
                    <option value="">All areas</option>
                    {allAreas.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </label>

                <label className="block rounded-lg border border-titanium/15 bg-obsidian px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-titanium">
                  Date (PKT)
                  <input
                    type="date"
                    name="date"
                    min={now}
                    defaultValue={tomorrow}
                    className="mt-1 block w-full bg-obsidian text-sm font-semibold text-glacier tabular-nums focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  className="min-h-14 rounded-lg bg-volt px-7 text-sm font-extrabold text-obsidian hover:bg-volt/90"
                >
                  Search courts →
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <Link
                  href="/ask"
                  prefetch={false}
                  className="inline-flex items-center gap-2 font-bold text-court-blue underline decoration-court-blue/50 underline-offset-4 hover:decoration-court-blue"
                >
                  ✦ Try Ask PlaySlot AI (English, اردو &amp; Roman Urdu)
                </Link>
                <Link href="/find" className="font-semibold text-glacier/85 underline underline-offset-4 hover:text-glacier">
                  Compare open slots by time
                </Link>
                <span className="text-xs text-titanium">Illustrative editorial sports imagery; not a real Lahore venue photo.</span>
              </div>
            </div>
          </section>

          {/* EDITORIAL SPORT PHOTOGRAPHY GRID */}
          <section className="flood-reveal-delay" aria-labelledby="sports-heading">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-volt">Instant discovery</p>
                <h2 id="sports-heading" className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight">
                  Browse by sport
                </h2>
              </div>
              <Link href="/venues" className="text-sm font-bold text-court-blue underline underline-offset-4 hover:text-glacier">
                View all venues →
              </Link>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
              {editorialSports.map((s) => (
                <Link
                  key={s.name}
                  href={`/venues?sport=${encodeURIComponent(s.name)}&date=${tomorrow}`}
                  className="group overflow-hidden rounded-xl border border-titanium/15 bg-midnight hover:border-volt/60"
                >
                  <div className="relative h-32 w-full overflow-hidden">
                    <Image
                      src={s.image}
                      alt={s.alt}
                      fill
                      sizes="(max-width: 640px) 50vw, 240px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-transparent to-transparent" />
                  </div>
                  <div className="p-3.5">
                    <p className="font-display text-xl font-bold uppercase leading-tight text-glacier group-hover:text-volt">
                      {s.name}
                    </p>
                    <p className="mt-0.5 text-xs text-titanium">{s.tag}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* ASK PLAYSLOT AI — Concept F Precision Command Panel */}
          <section
            aria-labelledby="ai-heading"
            className="grid items-center gap-8 rounded-2xl border border-titanium/20 bg-midnight p-7 sm:p-10 lg:grid-cols-[1.08fr_0.92fr]"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-court-blue">✦ Ask PlaySlot AI</p>
              <h2 id="ai-heading" className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">
                Find the exact hour your whole team can make.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-titanium">
                Paste everyone’s free times and total budget in English, Roman Urdu, or اردو. Gemini extracts the constraints while deterministic server code computes the overlap and checks live PostgreSQL availability — never inventing courts or prices.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  href="/ask"
                  prefetch={false}
                  className="rounded-lg bg-volt px-6 py-3 text-sm font-extrabold text-obsidian hover:bg-volt/90"
                >
                  Open Ask PlaySlot →
                </Link>
                <span className="text-xs text-titanium">Auto-translates replies · Privacy-safe history</span>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-court-blue/30 bg-obsidian p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-court-blue">Example team query (synthetic demo)</p>
              <p className="rounded-lg border border-titanium/15 bg-graphite/60 p-3.5 text-sm leading-relaxed text-glacier">
                “Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.”
              </p>
              <div className="rounded-lg border border-volt/40 bg-midnight p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <span className="rounded-full bg-volt px-2.5 py-0.5 text-obsidian">Shared window · 7:00–8:00 PM PKT</span>
                  <span className="tabular-nums text-emerald-g">PKR 3,000 total</span>
                </div>
                <p className="mt-2 font-display text-xl font-bold uppercase text-glacier">Demo Padel Club (synthetic) · Court A</p>
                <p className="mt-1 text-xs text-titanium">
                  2 × PKR 1,500 consecutive 30-min blocks open within your team overlap and PKR 3,000 budget.
                </p>
              </div>
            </div>
          </section>

          {/* EXPLORE LAHORE BY AREA */}
          {topAreas.length > 0 && (
            <section aria-labelledby="areas-heading">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-volt">
                    {directoryRows.length} Lahore directory locations
                  </p>
                  <h2 id="areas-heading" className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight">
                    Explore by neighbourhood
                  </h2>
                </div>
                <Link href="/venues" className="text-sm font-bold text-court-blue underline underline-offset-4">
                  Full directory →
                </Link>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {topAreas.map(([area, count]) => (
                  <Link
                    key={area}
                    href={`/venues?area=${encodeURIComponent(area)}&date=${tomorrow}`}
                    className="flex items-center justify-between rounded-xl border border-titanium/15 bg-midnight px-4 py-3.5 hover:border-volt/60"
                  >
                    <span className="font-semibold text-glacier">{area}</span>
                    <span className="rounded-full bg-graphite px-2.5 py-0.5 text-xs font-bold tabular-nums text-titanium">
                      {count}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* HOW IT WORKS */}
          <section aria-labelledby="how-heading">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-volt">Zero phone-tag booking</p>
            <h2 id="how-heading" className="mt-1 font-display text-4xl font-extrabold uppercase tracking-tight">
              How PlaySlot works
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {steps.map((st) => (
                <div key={st.num} className="rounded-xl border border-titanium/15 bg-midnight p-6">
                  <span className="font-display text-4xl font-extrabold text-volt tabular-nums">{st.num}</span>
                  <h3 className="mt-3 font-display text-2xl font-bold uppercase text-glacier">{st.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-titanium">{st.text}</p>
                </div>
              ))}
            </div>
          </section>

          {/* LIST YOUR VENUE — Community Lifestyle Split */}
          <section className="grid items-center gap-6 overflow-hidden rounded-2xl border border-titanium/20 bg-midnight md:grid-cols-[1.1fr_0.9fr]">
            <div className="p-7 sm:p-10">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-g">For Venue Owners</p>
              <h2 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tight">
                Fill every indoor court hour.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-titanium sm:text-base">
                Submit your venue to publish live 30/60/90-minute calendars, prevent double bookings atomically, and approve player requests from your phone.
              </p>
              <Link
                href="/list-venue"
                prefetch={false}
                className="mt-6 inline-flex rounded-lg bg-volt px-6 py-3 text-sm font-extrabold text-obsidian hover:bg-volt/90"
              >
                List your venue →
              </Link>
            </div>
            <div className="relative h-64 w-full md:h-full md:min-h-[280px]">
              <Image
                src="/arena/community-friends.jpg"
                alt="Illustrative lifestyle photo of friends entering an indoor sports club"
                fill
                sizes="(max-width: 768px) 100vw, 520px"
                className="object-cover object-top"
              />
            </div>
          </section>

          {/* FAQ */}
          <section aria-labelledby="faq-heading">
            <h2 id="faq-heading" className="font-display text-4xl font-extrabold uppercase tracking-tight">
              Frequently asked questions
            </h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {faqs.map((f) => (
                <div key={f.q} className="rounded-xl border border-titanium/15 bg-midnight p-5">
                  <h3 className="text-sm font-bold text-glacier">{f.q}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-titanium">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="border-t border-titanium/15 py-8 text-xs text-titanium">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p>© 2026 PlaySlot · Lahore Indoor Sports Marketplace (Asia/Karachi · PKR)</p>
            <div className="flex flex-wrap gap-5 font-semibold">
              <Link href="/venues" className="hover:text-glacier">Venues</Link>
              <Link href="/find" className="hover:text-glacier">Find a slot</Link>
              <Link href="/ask" prefetch={false} className="hover:text-glacier">Ask AI</Link>
              <Link href="/list-venue" prefetch={false} className="hover:text-glacier">List your venue</Link>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-titanium/80">
            All arena and lifestyle photography shown on this homepage is illustrative editorial imagery and does not represent photographs of specific listed Lahore venues.
          </p>
        </footer>
      </div>

      <MobileNav />
    </div>
  );
}
