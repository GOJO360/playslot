import Link from "next/link";
import { redirect } from "next/navigation";
import Platform from "./platform";
import { requireAccount } from "../../lib/auth/access";
import { field, panel, primary } from "../../components/calendar";
import { uuid } from "../../lib/bookings/links";
import { MfaVerifyForm } from "../../components/dashboard/mfa-card";

export const metadata = {
  title: "Administration | PlaySlot",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 10;
const STATUSES = ["all_open", "pending", "info_requested"] as const;
type QueueFilter = (typeof STATUSES)[number];

const checks = [
  "Location and original photos match the claimed venue",
  "Called an independently published business number (with explicit approval)",
  "Confirmed the applicant has authority to manage bookings",
  "Checked for duplicate venues and existing Lahore directory entries",
];

type Application = {
  id: string;
  name: string;
  area: string;
  address: string;
  sport: string;
  status: "pending" | "info_requested";
  created_at: string;
  updated_at: string;
  version: number;
  email: string;
  email_confirmed: boolean;
  evidence_note: string | null;
  review_note: string | null;
  possible_venue_duplicate: boolean;
  possible_directory_match: boolean;
  possible_duplicate: boolean;
  own_request: boolean;
  total_count: number;
};

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Karachi",
});

function safeFilter(value: unknown): QueueFilter {
  return STATUSES.includes(value as QueueFilter) ? (value as QueueFilter) : "all_open";
}

function safePage(value: unknown): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 1000 ? n : 1;
}

function adminHref(filter: QueueFilter, page: number, notice?: string) {
  const params = new URLSearchParams();
  if (filter !== "all_open") params.set("status", filter);
  if (page > 1) params.set("page", String(page));
  if (notice) params.set("notice", notice);
  const qs = params.toString();
  return qs ? "/admin?" + qs : "/admin";
}

async function reviewer({ requireAal2 = false } = {}) {
  const { supabase } = await requireAccount("account", "/admin");
  const access = await supabase.rpc("can_review");
  if (access.error || access.data !== true) redirect("/account?access=review");
  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const needsMfaStepUp = !aal.error && aal.data?.nextLevel === "aal2" && aal.data?.currentLevel !== "aal2";
  if (requireAal2 && (aal.error || aal.data?.currentLevel !== "aal2")) {
    redirect(needsMfaStepUp ? "/admin" : "/admin?notice=mfa_required");
  }
  const mfaEnrolled = !aal.error && aal.data?.nextLevel === "aal2";
  return { supabase, needsMfaStepUp, mfaEnrolled };
}

async function decide(form: FormData) {
  "use server";
  const { supabase: db } = await reviewer({ requireAal2: true });
  const application = String(form.get("id") ?? "");
  const outcome = String(form.get("outcome") ?? "");
  const reason = String(form.get("reason") ?? "").trim().replace(/\s+/g, " ");
  const versionRaw = Number(form.get("version"));
  const filter = safeFilter(form.get("filter"));
  const page = safePage(form.get("page"));

  if (!uuid(application) || !Number.isInteger(versionRaw) || versionRaw < 1) {
    redirect(adminHref(filter, page, "invalid"));
  }
  if (!["approved", "declined", "info_requested"].includes(outcome)) {
    redirect(adminHref(filter, page, "invalid"));
  }
  if (reason.length < 3 || reason.length > 500) {
    redirect(adminHref(filter, page, "reason"));
  }

  const verified = checks.every((_, i) => form.get("check" + i) === "yes");
  if (outcome === "approved" && !verified) {
    redirect(adminHref(filter, page, "invalid"));
  }
  if (outcome === "declined" && form.get("confirm_decline") !== "yes") {
    redirect(adminHref(filter, page, "confirm"));
  }

  const { error } = await db.rpc("decide_owner_v2", {
    application,
    outcome,
    verified: outcome === "approved" && verified,
    p_reason: reason,
    expected_version: versionRaw,
  });

  if (error) {
    if (error.code === "40001") redirect(adminHref(filter, page, "stale"));
    redirect(adminHref(filter, page, "failed"));
  }
  redirect(adminHref(filter, page, outcome));
}

const notices: Record<string, { tone: string; text: string }> = {
  approved: {
    tone: "border-lime bg-lime/30 text-navy",
    text: "Approved and logged. The verified owner can now open My venues to create courts, prices, and schedules.",
  },
  declined: {
    tone: "border-navy/20 bg-white text-navy",
    text: "Application declined and logged. No venue membership was granted.",
  },
  info_requested: {
    tone: "border-amber-300 bg-amber-50 text-amber-950",
    text: "Requested more details from the applicant. The application remains unverified until reviewed again.",
  },
  stale: {
    tone: "border-amber-400 bg-amber-100 text-amber-950",
    text: "This application changed since you opened the page. Review the latest state below before deciding.",
  },
  reason: {
    tone: "border-rose-300 bg-rose-50 text-rose-950",
    text: "Enter a clear decision reason (3 to 500 characters) before submitting.",
  },
  confirm: {
    tone: "border-rose-300 bg-rose-50 text-rose-950",
    text: "Tick the confirmation box before declining an application.",
  },
  invalid: {
    tone: "border-rose-300 bg-rose-50 text-rose-950",
    text: "Complete all four manual verification checks and enter a reason before approval.",
  },
  mfa_required: {
    tone: "border-amber-400 bg-amber-50 text-amber-950",
    text: "Two-factor authentication (TOTP) is required before submitting administrative decisions. Enroll an authenticator app in My account → 2FA, then retry.",
  },
  failed: {
    tone: "border-rose-300 bg-rose-50 text-rose-950",
    text: "Decision failed. Check for duplicate venues, directory matches, an unconfirmed account, or an earlier decision.",
  },
};

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string; change?: string; page?: string; status?: string }>;
}) {
  const { supabase: db, needsMfaStepUp, mfaEnrolled } = await reviewer();
  if (needsMfaStepUp) {
    return (
      <main className="mx-auto max-w-md space-y-5 px-4 py-12 text-navy">
        <Link href="/account" prefetch={false} className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">
          ← My account
        </Link>
        <section className={panel + " space-y-4"}>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-600">Two-factor verification required</p>
          <h1 className="text-2xl font-bold">Verify your 2FA code</h1>
          <p className="text-sm text-slate-600">
            Enter the 6-digit code from your authenticator app to unlock PlaySlot administration for this session.
          </p>
          <MfaVerifyForm returnTo="/admin" />
        </section>
      </main>
    );
  }
  const params = await searchParams;
  const filter = safeFilter(params.status);
  const page = safePage(params.page);

  const [{ data, error }, adminCheck] = await Promise.all([
    db.rpc("owner_queue_page", {
      p_page: page,
      p_page_size: PAGE_SIZE,
      p_status: filter,
    }),
    db.rpc("is_platform_admin"),
  ]);

  const isSuperAdmin = !adminCheck.error && adminCheck.data === true;
  const rows: Application[] = (data ?? []) as Application[];
  const totalCount = rows.length > 0 ? Number(rows[0].total_count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const noticeInfo = params.notice ? notices[params.notice] : undefined;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-navy sm:px-6">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm font-bold" aria-label="Reviewer navigation">
        <Link href="/account" prefetch={false} className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
          ← My account
        </Link>
        <Link href="/venues" className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4">
          Public directory
        </Link>
      </nav>

      <header className="h-auto rounded-3xl bg-navy p-5 text-white sm:p-7">
        <p className="text-xs font-bold uppercase tracking-widest text-lime">
          {isSuperAdmin ? "Platform super admin & reviewer console" : "Platform reviewer queue"}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {isSuperAdmin ? "Administration" : "Venue applications"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ice">
          Oldest open applications first. Humans verify location, original photos, business contact, and booking authority.
          Never collect CNICs or send personal documents to an AI model. Do not contact businesses without explicit approval.
        </p>
        <p className="mt-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs leading-relaxed text-ice">
          {mfaEnrolled ? (
            <span>2FA status: Active (AAL2 verified for this session). Super Admin privileges are granted or revoked in SQL Editor only.</span>
          ) : (
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span>Read-only preview: TOTP 2FA enrollment is required before performing administrative changes.</span>
              <Link href="/account#mfa" prefetch={false} className="rounded-full bg-lime px-3 py-1 font-bold text-navy hover:bg-white">
                Set up 2FA →
              </Link>
            </span>
          )}
        </p>
      </header>

      {isSuperAdmin && <Platform status={params.change} />}

      {isSuperAdmin && <h2 className="pt-2 text-2xl font-bold">Venue applications</h2>}

      <div className="flex flex-wrap items-center justify-between gap-3" role="navigation" aria-label="Filter applications">
        <div className="flex flex-wrap gap-2 text-sm font-bold">
          {(
            [
              ["all_open", "All open"],
              ["pending", "Pending review"],
              ["info_requested", "Awaiting applicant"],
            ] as const
          ).map(([key, label]) => (
            <Link
              key={key}
              href={adminHref(key, 1)}
              prefetch={false}
              aria-current={filter === key ? "page" : undefined}
              className={
                "inline-flex min-h-11 items-center rounded-full border px-4 py-2 motion-reduce:transition-none " +
                (filter === key
                  ? "border-navy bg-navy text-white"
                  : "border-navy/20 bg-white text-navy hover:bg-ice")
              }
            >
              {label}
            </Link>
          ))}
        </div>
        {!error && (
          <p className="text-sm text-slate-600 tabular-nums">
            {totalCount} open {totalCount === 1 ? "application" : "applications"} · Page {page} of {totalPages}
          </p>
        )}
      </div>

      {noticeInfo && (
        <p role="status" className={"rounded-2xl border p-4 text-sm font-semibold " + noticeInfo.tone}>
          {noticeInfo.text}
        </p>
      )}

      {error ? (
        <p role="alert" className={panel}>
          Unable to load venue applications. Refresh to retry.
        </p>
      ) : !rows.length ? (
        <section className={panel}>
          <p className="font-bold">No applications in this view.</p>
          <p className="mt-1 text-sm text-slate-600">
            {page > 1 ? "This page has no items. Return to page 1." : "New owner requests appear here oldest first."}
          </p>
          {page > 1 && (
            <Link href={adminHref(filter, 1)} prefetch={false} className="mt-3 inline-block text-sm font-bold underline">
              Go to page 1
            </Link>
          )}
        </section>
      ) : null}

      {rows.map((r) => {
        const q = encodeURIComponent([r.name, r.address, r.area, "Lahore"].join(", "));
        return (
          <article key={r.id} className={panel + " space-y-4 [overflow-wrap:anywhere]"}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{r.name}</h2>
                <p className="text-sm font-semibold text-slate-700">
                  {r.sport} · {r.area}
                </p>
              </div>
              <span
                className={
                  "rounded-full px-3 py-1 text-xs font-bold " +
                  (r.status === "info_requested"
                    ? "bg-amber-100 text-amber-950"
                    : "bg-ice text-navy")
                }
              >
                {r.status === "info_requested" ? "Info requested" : "Pending review"}
              </span>
            </div>

            <dl className="grid gap-2 rounded-2xl bg-ice p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-bold text-slate-600">Claimed address</dt>
                <dd>{r.address}</dd>
              </div>
              <div>
                <dt className="font-bold text-slate-600">Applicant contact</dt>
                <dd>
                  {r.email}{" "}
                  <span className="text-xs font-bold text-slate-600">
                    ({r.email_confirmed ? "Confirmed email" : "Unconfirmed email"})
                  </span>
                </dd>
              </div>
              <div>
                <dt className="font-bold text-slate-600">Submitted</dt>
                <dd className="tabular-nums">{dateFmt.format(new Date(r.created_at))} PKT</dd>
              </div>
              <div>
                <dt className="font-bold text-slate-600">Evidence status</dt>
                <dd>
                  {r.evidence_note ? (
                    <span>Applicant note: {r.evidence_note}</span>
                  ) : (
                    <span className="text-slate-600">No follow-up verification details submitted yet.</span>
                  )}
                </dd>
              </div>
            </dl>

            {r.review_note && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
                <strong>Previous reviewer note:</strong> {r.review_note}
              </p>
            )}

            <div className="flex flex-wrap gap-5 text-sm font-bold underline underline-offset-4">
              <a
                href={"https://www.google.com/maps/search/?api=1&query=" + q}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center"
              >
                Check map ↗
              </a>
              <a
                href={"https://www.google.com/search?q=" + q}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center"
              >
                Find independent business contact ↗
              </a>
            </div>

            {r.possible_venue_duplicate && (
              <p role="alert" className="rounded-2xl border border-amber-400 bg-amber-100 p-3 text-sm font-semibold text-amber-950">
                Existing PlaySlot venue match detected. Never transfer an existing manager&apos;s venue based on matching name or address; investigate manually.
              </p>
            )}

            {r.possible_directory_match && (
              <p role="alert" className="rounded-2xl border border-amber-400 bg-amber-100 p-3 text-sm font-semibold text-amber-950">
                Existing Lahore directory match detected. Directory listings require a separate claim workflow with independent proof and explicit operator approval.
              </p>
            )}

            {!r.email_confirmed && (
              <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-950">
                Applicant email is not confirmed. Approval is blocked until confirmation completes.
              </p>
            )}

            {r.own_request ? (
              <p className="rounded-2xl border border-navy/15 bg-ice p-3 text-sm font-bold">
                Another reviewer must decide your application. Self-review is blocked.
              </p>
            ) : (
              <div className="space-y-4 border-t border-navy/10 pt-4">
                {!r.possible_duplicate && r.email_confirmed && (
                  <form action={decide} className="space-y-3">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="version" value={r.version} />
                    <input type="hidden" name="filter" value={filter} />
                    <input type="hidden" name="page" value={page} />
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-bold">Manual verification checks (required for approval)</legend>
                      {checks.map((label, i) => (
                        <label key={label} className="flex items-start gap-3 py-1 text-sm">
                          <input type="checkbox" name={"check" + i} value="yes" required className="mt-1 size-4 shrink-0" />
                          <span>{label}</span>
                        </label>
                      ))}
                    </fieldset>
                    <label className="block text-sm font-bold">
                      Approval note (audited)
                      <input
                        type="text"
                        name="reason"
                        required
                        minLength={3}
                        maxLength={500}
                        placeholder="e.g. Verified public phone listing and confirmed booking authority"
                        className={field}
                      />
                    </label>
                    <button name="outcome" value="approved" className={primary}>
                      Approve and activate venue
                    </button>
                  </form>
                )}

                <details className="rounded-2xl border border-navy/15 bg-ice/70 p-4">
                  <summary className="cursor-pointer py-1 text-sm font-bold">Request more information</summary>
                  <form action={decide} className="mt-3 space-y-3">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="version" value={r.version} />
                    <input type="hidden" name="filter" value={filter} />
                    <input type="hidden" name="page" value={page} />
                    <p className="text-xs text-slate-600">
                      Ask for a public business listing, website, or booking phone reference. Never request CNICs or government ID documents.
                    </p>
                    <label className="block text-sm font-bold">
                      Details needed from applicant
                      <textarea
                        name="reason"
                        required
                        minLength={3}
                        maxLength={500}
                        rows={2}
                        placeholder="e.g. Share your official venue page or publicly listed business phone number."
                        className={field + " py-2"}
                      />
                    </label>
                    <button
                      name="outcome"
                      value="info_requested"
                      className="rounded-full border border-navy bg-white px-5 py-3 text-sm font-bold text-navy hover:bg-navy hover:text-white motion-reduce:transition-none"
                    >
                      Send information request
                    </button>
                  </form>
                </details>

                <details className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4">
                  <summary className="cursor-pointer py-1 text-sm font-bold text-rose-900">Decline application</summary>
                  <form action={decide} className="mt-3 space-y-3">
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="version" value={r.version} />
                    <input type="hidden" name="filter" value={filter} />
                    <input type="hidden" name="page" value={page} />
                    <label className="block text-sm font-bold text-rose-950">
                      Rejection reason (shown to applicant &amp; audited)
                      <textarea
                        name="reason"
                        required
                        minLength={3}
                        maxLength={500}
                        rows={2}
                        placeholder="e.g. Could not verify booking authority or venue matches an existing directory listing."
                        className={field + " py-2"}
                      />
                    </label>
                    <label className="flex items-start gap-3 text-sm font-semibold text-rose-950">
                      <input type="checkbox" name="confirm_decline" value="yes" required className="mt-1 size-4 shrink-0" />
                      <span>I confirm I want to decline this application. Rejection never grants venue membership.</span>
                    </label>
                    <button
                      name="outcome"
                      value="declined"
                      className="rounded-full bg-red-800 px-5 py-3 text-sm font-bold text-white hover:bg-red-900 motion-reduce:transition-none"
                    >
                      Confirm rejection
                    </button>
                  </form>
                </details>
              </div>
            )}
          </article>
        );
      })}

      {totalPages > 1 && (
        <nav className="flex items-center justify-between gap-4 pt-2 text-sm font-bold" aria-label="Queue pages">
          {page > 1 ? (
            <Link href={adminHref(filter, page - 1)} prefetch={false} className="inline-flex min-h-11 items-center underline underline-offset-4">
              ← Previous page
            </Link>
          ) : (
            <span className="text-slate-400">← Previous page</span>
          )}
          <span className="text-slate-600 tabular-nums">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link href={adminHref(filter, page + 1)} prefetch={false} className="inline-flex min-h-11 items-center underline underline-offset-4">
              Next page →
            </Link>
          ) : (
            <span className="text-slate-400">Next page →</span>
          )}
        </nav>
      )}
    </main>
  );
}
