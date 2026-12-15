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
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-4 py-8 sm:px-6">
      <Link href="/" className="brand mb-6 inline-flex items-center self-start font-bold" aria-label="PlaySlot home">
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
    </main>
  );
}
