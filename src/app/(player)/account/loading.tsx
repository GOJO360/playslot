export default function DashboardLoading() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-navy sm:px-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-36 animate-pulse rounded-3xl bg-navy/90 motion-reduce:animate-none" />
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="h-64 animate-pulse rounded-3xl border border-navy/10 bg-white motion-reduce:animate-none" />
        <div className="h-64 animate-pulse rounded-3xl border border-navy/10 bg-white motion-reduce:animate-none" />
      </div>
    </main>
  );
}
