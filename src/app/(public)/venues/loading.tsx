export default function VenuesLoading() {
  return (
    <div role="status" className="mx-auto max-w-6xl px-4 pb-24 pt-6 text-navy sm:px-8" aria-busy="true" aria-label="Loading venues">
      <div className="h-10 w-36 animate-pulse rounded-xl bg-navy/10 motion-reduce:animate-none" />
      <div className="mt-6 h-52 animate-pulse rounded-3xl bg-navy/90 motion-reduce:animate-none" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-3xl border border-navy/10 bg-white">
            <div className="h-32 animate-pulse bg-navy/10 motion-reduce:animate-none" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-28 animate-pulse rounded bg-navy/10 motion-reduce:animate-none" />
              <div className="h-6 w-48 animate-pulse rounded bg-navy/15 motion-reduce:animate-none" />
              <div className="h-4 w-36 animate-pulse rounded bg-navy/10 motion-reduce:animate-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
