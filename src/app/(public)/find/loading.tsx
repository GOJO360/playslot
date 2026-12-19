export default function FindLoading() {
  return (
    <div role="status" className="mx-auto max-w-5xl px-4 pb-24 pt-6 text-navy sm:px-8" aria-busy="true" aria-label="Loading open slots">
      <div className="h-10 w-36 animate-pulse rounded-xl bg-navy/10 motion-reduce:animate-none" />
      <div className="mt-6 h-44 animate-pulse rounded-3xl bg-navy/90 motion-reduce:animate-none" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-2xl border border-navy/10 bg-white motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
