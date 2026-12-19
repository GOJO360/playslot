import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[80vh] max-w-2xl flex-col items-start justify-center px-6 py-16 text-navy">
      <p className="inline-flex items-center gap-2 rounded-full bg-navy px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-lime">
        404 · Out of bounds
      </p>
      <h1 className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-5xl">
        We couldn&apos;t find that court or page.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        The link may have moved or expired. Jump back into Lahore indoor venues or ask PlaySlot AI to find a time for your team.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link
          href="/venues"
          className="rounded-full bg-lime px-6 py-3.5 text-sm font-bold text-navy hover:bg-[#a9d943] motion-reduce:transition-none"
        >
          Browse venues →
        </Link>
        <Link
          href="/ask"
          prefetch={false}
          className="rounded-full border border-navy/20 bg-white px-6 py-3.5 text-sm font-bold text-navy hover:border-navy motion-reduce:transition-none"
        >
          Ask PlaySlot AI
        </Link>
        <Link href="/" className="px-3 py-3 text-sm font-bold underline underline-offset-4">
          Back home
        </Link>
      </div>
    </main>
  );
}
