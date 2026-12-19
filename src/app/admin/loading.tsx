export default function AdminLoading() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-navy sm:px-6" aria-busy="true" aria-label="Loading administration">
      <div className="h-40 animate-pulse rounded-3xl bg-navy/90 motion-reduce:animate-none" />
      <div className="h-48 animate-pulse rounded-3xl border border-navy/10 bg-white motion-reduce:animate-none" />
    </main>
  );
}
