import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "../lib/auth/actions";

export default function AuthFrame({ title, subtitle, children, signedIn }: {
  title: string;
  subtitle: string;
  children: ReactNode;
  signedIn?: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid w-full max-w-lg items-stretch gap-8 lg:max-w-none lg:grid-cols-12">
        {/* Desktop split-screen athletic showcase (hidden on mobile for fast, clean forms) */}
        <aside className="relative isolate hidden flex-col justify-between overflow-hidden rounded-[28px] bg-obsidian p-10 text-glacier lg:col-span-5 lg:flex">
          <Image
            src="/arena/community-friends.jpg"
            alt="Illustrative lifestyle photo of friends entering an indoor sports club"
            fill
            priority
            sizes="42vw"
            className="-z-20 object-cover object-top"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              background:
                "linear-gradient(180deg, rgba(9,14,21,0.82) 0%, rgba(9,14,21,0.38) 46%, rgba(9,14,21,0.94) 100%)",
            }}
          />

          <Link href="/" className="brand inline-flex items-center self-start font-display font-bold text-white" aria-label="PlaySlot home">
            <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
              <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
              <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
            </svg>
            PlaySlot
          </Link>

          <div className="space-y-4">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-navy/70 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-lime">
              Lahore indoor sports
            </p>
            <p className="font-display text-3xl font-bold leading-tight tracking-tight">
              Your city. Your sport. <span className="text-lime">Your slot.</span>
            </p>
            <ul className="space-y-2 text-sm text-slate-200">
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                Live 30, 60 &amp; 90-minute transparent PKR quotes
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                Ask PlaySlot AI in English, Urdu &amp; Roman Urdu
              </li>
              <li className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                Protected bookings &amp; optional TOTP 2FA security
              </li>
            </ul>
          </div>
        </aside>

        {/* Form column */}
        <div className="flex flex-col justify-center lg:col-span-7 lg:px-6">
          <Link href="/" className="brand mb-6 inline-flex items-center self-start font-bold lg:hidden" aria-label="PlaySlot home">
            <svg viewBox="0 0 44 40" fill="currentColor" aria-hidden="true">
              <path d="M10 3h17C48 3 44 30 24 30h-8l-2 7H2z" />
              <path fill="#BCEB52" d="m20 9 12 7-16 8z" />
            </svg>
            PlaySlot
          </Link>
          <section className="overflow-hidden rounded-3xl border border-navy/10 bg-white shadow-sm">
            <div className="bg-navy px-6 py-7 text-white sm:p-8">
              <h1 className="m-0 flex items-center gap-4 text-3xl font-bold tracking-tight">
                <span className="stripes shrink-0 text-lime" aria-hidden="true" />
                {title}
              </h1>
              <p className="mt-3 text-slate-200">{subtitle}</p>
            </div>
            <div className="space-y-5 p-6 sm:p-8">
              {children}
              {signedIn && (
                <form action={signOut}>
                  <button className="w-full rounded-full border border-navy/25 py-3 font-bold hover:border-navy">
                    Sign out
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
