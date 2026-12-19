import { revalidatePath } from "next/cache";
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

async function togglePartnerVerified(form: FormData) {
  "use server";
  const { supabase } = await requireAccount("account", "/admin");
  const access = await supabase.rpc("is_platform_admin");
  if (access.error || access.data !== true) redirect("/account?access=review");
  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.error || aal.data?.currentLevel !== "aal2") {
    const needsStepUp = !aal.error && aal.data?.nextLevel === "aal2";
    redirect(needsStepUp ? "/admin" : "/admin?change=mfa_required");
  }
  const place = String(form.get("place") ?? "").trim();
  const verified = form.get("verified") === "true";
  const reason = String(form.get("reason") ?? "").trim().replace(/\s+/g, " ");
  if (
    form.get("confirm") !== "yes" ||
    !uuid(place) ||
    reason.length < 3 ||
    reason.length > 500 ||
    /\p{C}/u.test(reason)
  ) {
    redirect("/admin?change=invalid");
  }
  const result = await supabase.rpc("set_venue_partner_verified", {
    p_venue: place,
    p_verified: verified,
    p_reason: reason,
  });
  revalidatePath("/admin");
  redirect("/admin?change=" + (result.error ? "failed" : "saved"));
}

async function toggleInstantBooking(form: FormData) {
  "use server";
  const { supabase } = await requireAccount("account", "/admin");
  const access = await supabase.rpc("is_platform_admin");
  if (access.error || access.data !== true) redirect("/account?access=review");
  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.error || aal.data?.currentLevel !== "aal2") {
    const needsStepUp = !aal.error && aal.data?.nextLevel === "aal2";
    redirect(needsStepUp ? "/admin" : "/admin?change=mfa_required");
  }
  const place = String(form.get("place") ?? "").trim();
  const enabled = form.get("enabled") === "true";
  const reason = String(form.get("reason") ?? "").trim().replace(/\s+/g, " ");
  if (
    form.get("confirm") !== "yes" ||
    !uuid(place) ||
    reason.length < 3 ||
    reason.length > 500 ||
    /\p{C}/u.test(reason)
  ) {
    redirect("/admin?change=invalid");
  }
  const result = await supabase.rpc("set_venue_instant_booking", {
    p_venue: place,
    p_enabled: enabled,
    p_reason: reason,
  });
  revalidatePath("/admin");
  redirect("/admin?change=" + (result.error ? "failed" : "saved"));
}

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

  const [{ data, error }, statsRes, usersPageRes, bookingsPageRes, eventsPageRes] = await Promise.all([
    supabase.rpc("platform_overview"),
    supabase.rpc("admin_overview_stats"),
    supabase.rpc("admin_users_page", { p_search: null, p_role: null, p_page: 1, p_page_size: 20 }),
    supabase.rpc("admin_bookings_page", { p_status: null, p_page: 1, p_page_size: 20 }),
    supabase.rpc("admin_events_page", { p_action: null, p_page: 1, p_page_size: 25 }),
  ]);
  const stats = !statsRes.error && statsRes.data && typeof statsRes.data === "object"
    ? (statsRes.data as Record<string, number>)
    : null;
  type PageResult<T> = { total: number; page: number; page_size: number; items: T[] };
  const usersPage = !usersPageRes.error && usersPageRes.data
    ? (usersPageRes.data as PageResult<{ id: string; email: string; is_admin: boolean; is_reviewer: boolean; managed_venues: number }>)
    : null;
  const bookingsPage = !bookingsPageRes.error && bookingsPageRes.data
    ? (bookingsPageRes.data as PageResult<{ id: string; status: string; venue_name: string; court_name: string; sport: string; player_email: string; quote_pkr: number; is_demo: boolean; created_at: string }>)
    : null;
  const eventsPage = !eventsPageRes.error && eventsPageRes.data
    ? (eventsPageRes.data as PageResult<{ id: string; action: string; reason: string; actor_email: string; subject_email: string | null; venue_name: string | null; happened_at: string }>)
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

                <form action={toggleInstantBooking} className="space-y-3 rounded-2xl border border-navy/10 bg-white p-4">
                  <input type="hidden" name="place" value={v.id} />
                  <h3 className="text-sm font-bold">Instant Booking control (AAL2 required)</h3>
                  <p className="text-xs text-slate-600">
                    Only enable live Instant Booking for verified participating partners or designated demo venues. Every change is audited.
                  </p>
                  <label className="block text-sm font-bold">
                    Setting
                    <select className={field} name="enabled" defaultValue="false">
                      <option value="true">Enable Instant Booking</option>
                      <option value="false">Disable Instant Booking</option>
                    </select>
                  </label>
                  <label className="block text-sm font-bold">
                    Audit reason (3–500 characters)
                    <input
                      type="text"
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="e.g. Partnership verified / paused for maintenance"
                      className={field}
                    />
                  </label>
                  <label className="flex items-start gap-2.5 py-1 text-sm font-semibold">
                    <input type="checkbox" name="confirm" value="yes" required className="mt-1 size-4 shrink-0" />
                    <span>Confirm Instant Booking status change</span>
                  </label>
                  <button className={primary}>Update Instant Booking</button>
                </form>

                <form action={togglePartnerVerified} className="space-y-3 rounded-2xl border border-navy/10 bg-ice/60 p-4">
                  <input type="hidden" name="place" value={v.id} />
                  <h3 className="text-sm font-bold">Partnership verification (AAL2 required)</h3>
                  <p className="text-xs text-slate-600">
                    Revoking partnership automatically disables live Instant Booking for non-demo venues. Every decision is audited.
                  </p>
                  <label className="block text-sm font-bold">
                    Partnership status
                    <select className={field} name="verified" defaultValue="false">
                      <option value="true">Verify partner</option>
                      <option value="false">Revoke partnership (auto-disables Instant Booking)</option>
                    </select>
                  </label>
                  <label className="block text-sm font-bold">
                    Audit reason (3–500 characters)
                    <input
                      type="text"
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="e.g. Agreement signed / contract ended"
                      className={field}
                    />
                  </label>
                  <label className="flex items-start gap-2.5 py-1 text-sm font-semibold">
                    <input type="checkbox" name="confirm" value="yes" required className="mt-1 size-4 shrink-0" />
                    <span>Confirm partnership verification change</span>
                  </label>
                  <button className={primary}>Update partnership</button>
                </form>
              </div>
            </details>
          ))}
        </div>
      </details>

      {usersPage && (
        <details className={panel}>
          <summary className="cursor-pointer py-1 text-base font-bold">
            Paginated user directory ({usersPage.total} total · showing {usersPage.items.length})
          </summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-navy/10 text-slate-600">
                  <th className="py-2 pr-3 font-bold">Email</th>
                  <th className="py-2 pr-3 font-bold">Role</th>
                  <th className="py-2 font-bold">Venues managed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy/10">
                {usersPage.items.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 pr-3 font-medium">{u.email}</td>
                    <td className="py-2 pr-3">
                      {u.is_admin ? "Super Admin" : u.is_reviewer ? "Reviewer" : u.managed_venues > 0 ? "Manager" : "Player"}
                    </td>
                    <td className="py-2 tabular-nums">{u.managed_venues}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {bookingsPage && (
        <details className={panel}>
          <summary className="cursor-pointer py-1 text-base font-bold">
            Cross-venue booking oversight ({bookingsPage.total} total · showing {bookingsPage.items.length})
          </summary>
          {!bookingsPage.items.length ? (
            <p className="mt-3 text-sm text-slate-600">No bookings recorded yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-navy/10 text-slate-600">
                    <th className="py-2 pr-3 font-bold">Venue / Court</th>
                    <th className="py-2 pr-3 font-bold">Player</th>
                    <th className="py-2 pr-3 font-bold">Status</th>
                    <th className="py-2 font-bold">Quote (PKR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/10">
                  {bookingsPage.items.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 pr-3 font-medium">
                        {b.venue_name} · {b.court_name}
                        {b.is_demo && <span className="ml-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold">Demo</span>}
                      </td>
                      <td className="py-2 pr-3">{b.player_email ?? "Unknown"}</td>
                      <td className="py-2 pr-3 font-bold uppercase">{b.status}</td>
                      <td className="py-2 tabular-nums font-bold">{b.quote_pkr.toLocaleString("en-US")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </details>
      )}

      <details className={panel}>
        <summary className="cursor-pointer py-1 text-base font-bold">
          Recent platform changes ({eventsPage ? eventsPage.total : events.length})
        </summary>
        {eventsPage ? (
          !eventsPage.items.length ? (
            <p className="mt-3 text-sm text-slate-600">No platform changes recorded yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-navy/10 text-sm">
              {eventsPage.items.map((e) => (
                <li className="py-2.5" key={e.id}>
                  <p className="font-semibold">
                    <span className="tabular-nums text-slate-600">
                      {eventTimeFmt.format(new Date(e.happened_at))} PKT
                    </span>{" "}
                    · {e.actor_email ?? "Unknown"} · <span className="uppercase">{e.action}</span>
                    {e.subject_email ? " " + e.subject_email : ""}
                    {e.venue_name ? " · " + e.venue_name : ""}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">Reason: {e.reason}</p>
                </li>
              ))}
            </ul>
          )
        ) : !events.length ? (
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
