import type { ReactNode } from "react";
import Link from "next/link";
import { signOut } from "../../lib/auth/actions";
import PageEffects from "../page-effects";

export function Dashboard({ manager = false, hasVenues, heading, subtitle, actions, children }: {
  manager?: boolean; hasVenues?: boolean; heading: string; subtitle: string;
  actions?: ReactNode; children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-6xl space-y-5 px-4 pb-24 sm:px-8">
      <nav className="flex min-h-14 items-center justify-between gap-2 pt-4 text-sm font-bold">
        <Link href="/" className="brand inline-flex items-center" aria-label="PlaySlot home">
          <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
            <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
            <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
          </svg>
          PlaySlot
        </Link>
        <div className="flex items-center gap-3 sm:gap-6">
          {manager ? <Link href="/account" prefetch={false} className="py-3 hover:underline">My account</Link> :
            hasVenues && <Link href="/manager" prefetch={false} className="py-3 hover:underline">My venues</Link>}
          <form action={signOut}>
            <button className="rounded-full border border-navy/20 px-3 py-2.5 hover:border-navy sm:px-5">Sign out</button>
          </form>
        </div>
      </nav>
      <section className="flood-reveal relative isolate overflow-hidden rounded-2xl border border-titanium/20 bg-obsidian p-6 text-glacier sm:px-9 sm:py-8">
        <svg viewBox="0 0 350 240" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6"
          className="pointer-events-none absolute -right-24 top-1/2 -z-10 h-72 -translate-y-1/2 text-volt opacity-15 sm:-right-8 sm:opacity-30">
          <g transform="rotate(-26 190 120)">
            <rect className="court-draw" x="56" y="38" width="330" height="164" rx="3" />
            <path className="court-draw" d="M221 38v164M114 38v164M328 38v164M114 120h214" />
            <circle cx="160" cy="78" r="9" fill="currentColor" />
          </g>
        </svg>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-volt">
          <span className="h-2 w-2 rounded-full bg-volt" aria-hidden="true" />{manager ? "Venue manager" : "My account"}
        </p>
        <h1 className="mb-2 mt-3 max-w-xl break-words font-display text-4xl font-extrabold uppercase tracking-tight sm:text-5xl">{heading}</h1>
        <p className="max-w-xl break-words text-sm leading-relaxed text-titanium">{subtitle}</p>
        {actions}
      </section>
      {children}
      <PageEffects findHref={manager ? undefined : "/find"} />
    </main>
  );
}

export function LoadError({ label, href }: { label: string; href: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-900">
      Couldn’t load {label}. <a className="font-bold underline underline-offset-4" href={href}>Try again</a>
    </p>
  );
}
