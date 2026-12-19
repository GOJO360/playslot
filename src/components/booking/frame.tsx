import MobileNav from "../mobile-nav";
import PageEffects from "../page-effects";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatClock12 } from "../../lib/bookings/arena";

const day = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi", weekday: "short", day: "numeric", month: "short", year: "numeric",
});

export function BookingTime({ start, minutes }: { start: string; minutes: number }) {
  const from = new Date(start);
  const end = new Date(from.getTime() + minutes * 60000);
  const tomorrow = day.format(from) !== day.format(end);
  return (
    <div className="space-y-1">
      <p className="text-sm text-slate-600">{day.format(from)} · {minutes} min</p>
      <p className="text-xl font-bold tracking-tight tabular-nums">
        {formatClock12(start)} – {formatClock12(end.toISOString())}
        <span className="ml-2 text-sm font-normal text-slate-600">{tomorrow && "next day · "}PKT</span>
      </p>
    </div>
  );
}

export function BookingFrame({ title, subtitle, children, manager = false, findHref = "/find", wide = false }: {
  title: string; subtitle: string; children: ReactNode; manager?: boolean; findHref?: string; wide?: boolean;
}) {
  return (
    <div className="min-h-screen bg-ice pb-28 text-navy md:pb-16">
      <main className={"mx-auto px-4 sm:px-8 " + (wide ? "max-w-5xl" : "max-w-3xl")}>
      <nav className="flex items-center justify-between gap-3 py-5 text-sm font-bold">
        <Link href="/" className="brand inline-flex items-center" aria-label="PlaySlot home">
          <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
            <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
            <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
          </svg>
          PlaySlot
        </Link>
        <div className="flex gap-4">
          <Link data-find className="hover:underline" href={manager ? "/manager" : findHref} prefetch={false}>
            {manager ? "My venues" : "Open slots"}
          </Link>
          <Link className="hover:underline" href="/account" prefetch={false}>Account</Link>
        </div>
      </nav>
      <section className="mb-5 rounded-3xl bg-navy p-6 text-white sm:p-8">
        <p className="eyebrow flex items-center gap-3 font-bold uppercase text-lime">
          <span className="stripes" aria-hidden="true" />{manager ? "Venue manager" : "Player"}
        </p>
        <h1 className="mb-2 mt-4 break-words text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="break-words text-sm leading-relaxed text-slate-300">{subtitle}</p>
      </section>
      {children}
      <PageEffects findHref={manager ? undefined : findHref} />
      </main>
      {!manager && <MobileNav />}
    </div>
  );
}
