import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/auth/access";
import { field, panel, primary } from "../../components/calendar";
import { uuid } from "../../lib/bookings/links";

type User = {
  id: string;
  email: string;
  confirmed: boolean;
  admin: boolean;
  reviewer: boolean;
};

type Venue = {
  id: string;
  name: string;
  area: string;
  managers: string[];
};

type Event = {
  id: string;
  action: string;
  actor: string;
  subject: string | null;
  venue: string | null;
  reason: string;
  happened_at: string;
};

const eventTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Karachi",
});

async function change(form: FormData) {
  "use server";
  const { supabase } = await requireAccount("account", "/admin");
  const access = await supabase.rpc("is_platform_admin");
  if (access.error || access.data !== true) redirect("/account?access=review");
  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.error || aal.data?.currentLevel !== "aal2") {
    const needsStepUp = !aal.error && aal.data?.nextLevel === "aal2";
    redirect(needsStepUp ? "/admin" : "/admin?change=mfa_required");
  }

  const get = (key: string) => {
    const all = form.getAll(key);
    if (all.length > 1) return "\u0000";
    return String(all[0] ?? "").trim().replace(/\s+/g, " ");
  };
  const hasControl = (value: string) => /\p{C}/u.test(value);
  const operation = get("operation");
  const reason = get("reason");
  const person = get("person");
  const place = get("place");
  const title = get("title");
  const district = get("district");
  const venueAction = ["assign", "remove", "edit"].includes(operation);

  if (
    get("confirm") !== "yes" ||
    !["assign", "remove", "edit", "reviewer", "revoke"].includes(operation) ||
    hasControl(reason) ||
    hasControl(title) ||
    hasControl(district) ||
    reason.length < 3 ||
    reason.length > 500 ||
    (venueAction && !uuid(place)) ||
    (operation !== "edit" && !uuid(person)) ||
    (operation === "edit" && (title.length < 2 || title.length > 80 || district.length < 2 || district.length > 60))
  ) {
    redirect("/admin?change=invalid");
  }

  const result = await supabase.rpc("platform_change", {
    operation,
    person: operation === "edit" ? null : person,
    place: venueAction ? place : null,
    title: operation === "edit" ? title : null,
    district: operation === "edit" ? district : null,
    p_reason: reason,
  });

  redirect(result.error ? "/admin?change=failed" : "/admin?change=saved");
}

function Confirm({
  action,
  label,
  placeholder,
  danger = false,
}: {
  action: string;
  label: string;
  placeholder: string;
  danger?: boolean;
}) {
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-sm font-bold">
        Audit reason (3–500 characters)
        <input
          type="text"
          name="reason"
          required
          minLength={3}
          maxLength={500}
          placeholder={placeholder}
          className={field}
        />
      </label>
      <label className="flex items-start gap-2.5 py-1 text-sm font-semibold">
        <input type="checkbox" name="confirm" value="yes" required className="mt-1 size-4 shrink-0" />
        <span>Confirm this platform change</span>
      </label>
      <button
        name="operation"
        value={action}
        className={
          danger
            ? "rounded-full bg-red-800 px-5 py-3 text-sm font-bold text-white hover:bg-red-900 motion-reduce:transition-none"
            : primary
        }
      >
        {label}
      </button>
    </div>
  );
}

export default async function Platform({ status }: { status?: string }) {
  const { supabase } = await requireAccount("account", "/admin");
  const access = await supabase.rpc("is_platform_admin");
  if (access.error || access.data !== true) return null;

  const [{ data, error }, statsRes] = await Promise.all([
    supabase.rpc("platform_overview"),
    supabase.rpc("admin_overview_stats"),
  ]);
  const stats = !statsRes.error && statsRes.data && typeof statsRes.data === "object"
    ? (statsRes.data as Record<string, number>)
    : null;
  if (error || !data) {
    return (
      <p role="alert" className={panel}>
        Unable to load platform administration data. Refresh to retry.
      </p>
    );
  }

  const users: User[] = data.users ?? [];
  const venues: Venue[] = data.venues ?? [];
  const events: Event[] = data.events ?? [];
  const email = (id: string) => users.find((u) => u.id === id)?.email ?? "Former account";
  const venueName = (id: string) => venues.find((v) => v.id === id)?.name ?? "Venue";

  return (
    <section className="space-y-4 [overflow-wrap:anywhere]" aria-labelledby="super-admin-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="super-admin-heading" className="text-2xl font-bold">
          Platform administration
        </h2>
        <span className="rounded-full bg-navy px-3 py-1 text-xs font-bold text-lime">Super Admin</span>
      </div>
      <p className="text-sm leading-relaxed text-slate-600">
        Manage platform reviewers, bookable venues, and venue manager assignments. Super Admin privileges themselves can only be granted or revoked via Supabase SQL Editor. Every change requires confirmation and an audited reason.
      </p>

      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Platform KPIs">
          {[
            { label: "Users", value: stats.users },
            { label: "Venues", value: stats.venues },
            { label: "Demo / Partner", value: `${stats.demo_venues} / ${stats.partner_venues}` },
            { label: "Courts", value: stats.courts },
            { label: "Pending bookings", value: stats.pending_bookings },
            { label: "AI searches today", value: stats.ai_searches_today },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl border border-navy/10 bg-white p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-aa">{k.label}</p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-navy">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {status && (
        <p
          role="status"
          className={
            "rounded-2xl border p-4 text-sm font-semibold " +
            (status === "saved"
              ? "border-lime bg-lime/30 text-navy"
              : "border-rose-300 bg-rose-50 text-rose-950")
          }
        >
          {status === "saved"
            ? "Platform change saved and recorded in the audit log."
            : status === "mfa_required"
              ? "Two-factor authentication (TOTP) is required before making platform administration changes. Enroll an authenticator app in My account → 2FA."
              : status === "invalid"
                ? "Check your confirmation box, audit reason (3–500 characters), and field values."
                : "Change failed. Verify account confirmation, duplicate constraints, and current permissions."}
        </p>
      )}

      <details className={panel}>
        <summary className="cursor-pointer py-1 text-base font-bold">
          Users &amp; reviewers ({users.length})
        </summary>
        <p className="py-3 text-sm text-slate-600">
          Reviewers can inspect venue applications and approve new venues. Grant reviewer access only to trusted, confirmed staff accounts—never demo or shared accounts.
        </p>
        <div className="divide-y divide-navy/10">
          {users.map((u) => {
            const managed = venues.filter((v) => v.managers.includes(u.id)).map((v) => v.name);
            return (
              <div key={u.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm">{u.email}</strong>
                  <span className="rounded-full bg-ice px-2.5 py-0.5 text-xs font-bold text-navy">
                    {u.admin ? "Super Admin" : u.reviewer ? "Reviewer" : u.confirmed ? "Player" : "Unconfirmed"}
                  </span>
                </div>
                {managed.length > 0 && (
                  <p className="mt-1 text-xs text-slate-600">Manages: {managed.join(", ")}</p>
                )}
                {!u.admin && (u.confirmed || u.reviewer) && (
                  <details className="mt-2 rounded-xl border border-navy/10 bg-ice/60 p-3">
                    <summary className="cursor-pointer text-xs font-bold">
                      {u.reviewer ? "Revoke reviewer access" : "Grant reviewer access"}
                    </summary>
                    <form action={change}>
                      <input type="hidden" name="person" value={u.id} />
                      <Confirm
                        action={u.reviewer ? "revoke" : "reviewer"}
                        label={u.reviewer ? "Revoke reviewer access" : "Grant reviewer access"}
                        placeholder={u.reviewer ? "e.g. Reviewer role no longer needed" : "e.g. Trusted staff reviewer for Lahore applications"}
                        danger={u.reviewer}
                      />
                    </form>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      </details>

      <details className={panel}>
        <summary className="cursor-pointer py-1 text-base font-bold">
          Bookable venues &amp; managers ({venues.length})
        </summary>
        <p className="py-3 text-sm text-slate-600">
          Edit bookable venue names/areas or assign/remove verified managers. The 21 informational Lahore directory entries remain separate and read-only.
        </p>
        <div className="divide-y divide-navy/10">
          {venues.map((v) => (
            <details key={v.id} className="py-3">
              <summary className="cursor-pointer py-1 text-sm font-bold">
                {v.name} · {v.area} ({v.managers.length} {v.managers.length === 1 ? "manager" : "managers"})
              </summary>
              <div className="mt-3 space-y-4 pl-1">
                <form action={change} className="space-y-3 rounded-2xl border border-navy/10 bg-ice/60 p-4">
                  <input type="hidden" name="place" value={v.id} />
                  <h3 className="text-sm font-bold">Edit venue details</h3>
                  <label className="block text-sm font-bold">
                    Venue name
                    <input className={field} name="title" required minLength={2} maxLength={80} defaultValue={v.name} />
                  </label>
                  <label className="block text-sm font-bold">
                    Area
                    <input className={field} name="district" required minLength={2} maxLength={60} defaultValue={v.area} />
                  </label>
                  <Confirm action="edit" label="Save venue" placeholder="e.g. Updated official venue spelling or neighbourhood" />
                </form>

                {v.managers.length > 0 && (
                  <div className="space-y-2 rounded-2xl border border-navy/10 bg-white p-4">
                    <h3 className="text-sm font-bold">Assigned managers</h3>
                    {v.managers.map((id) => (
                      <details key={id} className="border-t border-navy/10 pt-2">
                        <summary className="cursor-pointer text-sm font-semibold">{email(id)} — Remove</summary>
                        <form action={change} className="mt-2">
                          <input type="hidden" name="person" value={id} />
                          <input type="hidden" name="place" value={v.id} />
                          <Confirm
                            action="remove"
                            label="Remove manager"
                            placeholder="e.g. Manager no longer operates this venue"
                            danger
                          />
                        </form>
                      </details>
                    ))}
                  </div>
                )}

                <form action={change} className="space-y-3 rounded-2xl border border-navy/10 bg-ice/60 p-4">
                  <input type="hidden" name="place" value={v.id} />
                  <h3 className="text-sm font-bold">Assign verified manager</h3>
                  <label className="block text-sm font-bold">
                    Confirmed account
                    <select className={field} name="person" required defaultValue="">
                      <option value="">Select a confirmed account</option>
                      {users
                        .filter((u) => u.confirmed && !u.admin && !v.managers.includes(u.id))
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.email}
                          </option>
                        ))}
                    </select>
                  </label>
                  <Confirm
                    action="assign"
                    label="Assign manager"
                    placeholder="e.g. Verified owner confirmed via independent business contact"
                  />
                </form>
              </div>
            </details>
          ))}
        </div>
      </details>

      <details className={panel}>
        <summary className="cursor-pointer py-1 text-base font-bold">
          Recent platform changes ({events.length})
        </summary>
        {!events.length ? (
          <p className="mt-3 text-sm text-slate-600">No platform changes recorded yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-navy/10 text-sm">
            {events.map((e) => (
              <li className="py-2.5" key={e.id}>
                <p className="font-semibold">
                  <span className="tabular-nums text-slate-600">
                    {eventTimeFmt.format(new Date(e.happened_at))} PKT
                  </span>{" "}
                  · {email(e.actor)} · <span className="uppercase">{e.action}</span>
                  {e.subject ? " " + email(e.subject) : ""}
                  {e.venue ? " · " + venueName(e.venue) : ""}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">Reason: {e.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </details>
    </section>
  );
}
