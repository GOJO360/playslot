import Link from "next/link";
import PageEffects from "../../components/page-effects";

const steps = [
  {
    title: "Browse venues",
    text: "Filter indoor venues by sport, neighbourhood and date.",
    icon: <><circle cx="9" cy="8" r="4" /><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m1-17a4 4 0 0 1 0 8m2 3a4 4 0 0 1 3 4v2" /></>,
  },
  {
    title: "Compare open slots",
    text: "Compare prices and start times, or ask PlaySlot to find a time everyone can play.",
    icon: <><circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5m-10.5-14v4l2.5 1.5" /></>,
  },
  {
    title: "Request a slot",
    text: "Send your pick to the venue and wait for confirmation before you play.",
    icon: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7.5 3v4m9-4v4M3 10h18m-12 5.5 2 2 4-4" /></>,
  },
];

export default function Home() {
  return (
    <div className="shell mx-auto">
      <header className="flex items-center justify-between">
        <a href="#home" className="brand inline-flex items-center font-bold" aria-label="PlaySlot home">
          <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
            <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
            <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
          </svg>
          PlaySlot
        </a>
        <nav className="flex items-center gap-3 sm:gap-6">
          <Link href="/account" prefetch={false} className="py-3 text-[13px] font-semibold hover:underline sm:text-[15px]">Account</Link>
          <a className="guide-link inline-flex items-center gap-2 rounded-full border border-navy/20 font-semibold hover:border-navy" href="#how-it-works">
            How it works
            <svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
              <path d="M10 2v15m-6-6 6 6 6-6" />
            </svg>
          </a>
        </nav>
      </header>
      <main>
        <section id="home" className="hero relative isolate overflow-hidden bg-navy text-white" aria-labelledby="headline">
          <div className="hero-photo absolute inset-0 -z-10" />
          <p className="eyebrow flex items-center gap-3 font-bold uppercase">
            <span className="stripes text-lime" aria-hidden="true" />
            Indoor sports
          </p>
          <h1 id="headline" className="font-bold">
            Find your <br />next <em className="text-lime">court</em>
          </h1>
          <p className="intro text-ice">
            Compare indoor venues across the city, check prices and request a time to play.
          </p>
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
            <Link data-find href="/venues" className="example-button inline-flex items-center gap-4 rounded-full bg-lime font-bold text-navy hover:bg-white">Browse venues <span aria-hidden="true">→</span></Link>
            <Link href="/ask" prefetch={false} className="py-3 text-sm font-bold underline underline-offset-4">Ask PlaySlot</Link>
          </div>
        </section>
        <section id="how-it-works" className="guide" aria-labelledby="guide-heading">
          <h2 id="guide-heading" className="flex items-center gap-4 font-bold">
            <span className="stripes text-lime" aria-hidden="true" />
            How it works
          </h2>
          <ol className="grid gap-3 md:grid-cols-3 lg:gap-5">
            {steps.map(({ title, text, icon }, index) => (
              <li key={title} className="step relative rounded-2xl border border-navy/10 bg-white">
                <div className="step-icon grid place-items-center rounded-xl bg-lime">
                  <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true">
                    {icon}
                  </svg>
                </div>
                <span className="step-number absolute font-bold" aria-hidden="true">0{index + 1}</span>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-2 text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="mb-10 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-navy p-6 text-white"><h2 className="text-2xl font-bold">Own an indoor sports venue?</h2><Link href="/list-venue" className="rounded-full bg-lime px-5 py-3 font-bold text-navy">List your venue</Link></section>
        <PageEffects findHref="/venues" findLabel="Browse venues" />
      </main>
    </div>
  );
}
