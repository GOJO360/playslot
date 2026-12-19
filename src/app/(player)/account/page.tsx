import Link from "next/link";
import { requireAccount } from "../../../lib/auth/access";
import { clock, price } from "../../../lib/availability/time";
import { upcoming } from "../../../lib/bookings/history";
import { panel, primary } from "../../../components/calendar";
import { Dashboard, LoadError } from "../../../components/dashboard/frame";
import ProfileForm from "../../../components/dashboard/profile-form";
import MfaCard from "../../../components/dashboard/mfa-card";
import NotificationsCard from "../../../components/dashboard/notifications-card";
import SavedVenuesCard from "../../../components/dashboard/saved-venues-card";

export const metadata = { title: "My account | PlaySlot" };

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", weekday: "short", timeZone: "Asia/Karachi",
});

function Schedule({ list, pending = false }: {
  list: Awaited<ReturnType<typeof upcoming>>; pending?: boolean;
}) {
  const title = pending ? "Pending requests" : "Upcoming bookings";
  return (
    <section className={panel} aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {list && <span className={"rounded-full px-3 py-1 text-xs font-bold " +
          (pending ? "bg-amber-100 text-amber-950" : "bg-lime/60")}>
          {list.count} {pending ? "pending" : "confirmed"}
        </span>}
      </div>
      {!list ? <div className="mt-4"><LoadError label={title.toLowerCase()} href="/account" /></div> :
        !list.count ? (
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            {pending ? "No requests are waiting for venue approval." : "Your next confirmed game will appear here."}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-navy/10">
            {list.items.map(b => (
              <li key={b.id} className="grid min-w-0 gap-2 pt-4 [&:not(:last-child)]:pb-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="font-bold">{dateLabel.format(new Date(b.starts_at))} · {clock(b.starts_at)} PKT</p>
                  <p className="text-sm font-semibold">{price(b.quote_pkr)}</p>
                </div>
                <div className="break-words text-sm leading-relaxed text-slate-600">
                  <p className="font-semibold text-navy">{b.venue_name} · {b.area}</p>
                  {b.court_name} · {b.sport} · {b.minutes} min
                </div>
              </li>
            ))}
          </ul>
        )}
      {list && list.count > list.items.length && <Link href="/bookings" prefetch={false}
        className="mt-4 inline-block text-sm font-bold underline underline-offset-4">See all in My bookings</Link>}
    </section>
  );
}

export default async function AccountPage({ searchParams }: {
  searchParams: Promise<{ access?: string; error?: string }>;
}) {
  const { user, supabase, venues } = await requireAccount("account");
  const [params, profile, confirmed, pending, reviewer, platformAdmin, aalRes, factorsRes] = await Promise.all([
    searchParams,
    supabase.from("profiles").select("display_name, ask_language, created_at").eq("id", user.id).single(),
    upcoming(supabase, "confirmed"), upcoming(supabase, "pending"),
    supabase.rpc("can_review"),
    supabase.rpc("is_platform_admin"),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  const manager = venues.length > 0;
  const isSuperAdmin = !platformAdmin.error && platformAdmin.data === true;
  const isReviewer = !reviewer.error && reviewer.data === true;
  const totpFactorId = !factorsRes.error ? (factorsRes.data?.totp[0]?.id ?? null) : null;
  const currentAal = !aalRes.error ? (aalRes.data?.currentLevel ?? null) : null;
  const nextAal = !aalRes.error ? (aalRes.data?.nextLevel ?? null) : null;
  const name = profile.data?.display_name;
  const empty = confirmed?.count === 0 && pending?.count === 0;

  return (
    <Dashboard hasVenues={manager} heading={name ? "Welcome, " + name : "Your game plan"}
      subtitle={empty ? "Find an open court or ask PlaySlot when your team can play." :
        "Keep track of your next games and requests. All times are in Karachi time."}
      actions={
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm font-bold">
          <Link href="/venues" className={primary}>Browse venues</Link>
          <Link data-find href="/find" prefetch={false} className={primary}>Find a Slot</Link>
          <Link href="/ask" prefetch={false} className="rounded-full border border-white/40 px-4 py-3 hover:bg-white/10">
            Ask PlaySlot
          </Link>
          <Link href="/bookings" prefetch={false} className="py-2 underline underline-offset-4 sm:ml-2">My bookings</Link>
        </div>
      }>
      {(isSuperAdmin || isReviewer) && (
        <Link href="/admin" prefetch={false} className={primary}>
          {isSuperAdmin ? "Platform administration" : "Review venue applications"}
        </Link>
      )}
      {params.access === "review" && <p role="alert" className={panel}>Venue review requires platform approval.</p>}
      {params.access === "denied" && !manager && (
        <p role="alert" className={panel}>Manager access requires a venue assignment.</p>
      )}
      {params.error === "logout" && <p role="alert">Sign-out failed. Please try again.</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(340px,1fr)]">
        <div className="min-w-0 space-y-5">
          <NotificationsCard />
          <SavedVenuesCard />
          <Schedule list={confirmed} />
          <Schedule list={pending} pending />
        </div>
        <section className={panel + " min-w-0"} aria-label="Profile settings">
          {profile.data ? (
            <>
              <ProfileForm name={name ?? ""} language={profile.data.ask_language} />
              <MfaCard
                factorId={totpFactorId}
                currentLevel={currentAal}
                nextLevel={nextAal}
                isStaff={isSuperAdmin || isReviewer}
              />
              <div className="mt-6 border-t pt-4 text-sm leading-relaxed text-slate-600">
                <p className="break-all font-bold text-navy">{user.email}</p>
                <p>{manager ? "Player and venue manager" : "Player"} · Member since {new Date(profile.data.created_at)
                  .toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "Asia/Karachi" })}</p>
              </div>
            </>
          ) : <LoadError label="profile settings" href="/account" />}
        </section>
      </div>
    </Dashboard>
  );
}
