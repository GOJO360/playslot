import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAccount } from "../../lib/auth/access";
import { panel } from "../calendar";

type NotificationRow = {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Karachi",
});

async function markRead(form: FormData) {
  "use server";
  const id = String(form.get("id") ?? "");
  if (!id) return;
  const { supabase } = await requireAccount("account", "/account");
  await supabase.rpc("mark_notification_read", { p_id: id });
  revalidatePath("/account");
}

async function markAllRead() {
  "use server";
  const { supabase } = await requireAccount("account", "/account");
  await supabase.rpc("mark_all_notifications_read");
  revalidatePath("/account");
}

export default async function NotificationsCard() {
  const { user, supabase } = await requireAccount("account", "/account");
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(15);

  if (error || !Array.isArray(data)) return null;
  const items = data as NotificationRow[];
  const unread = items.filter((n) => !n.read_at).length;

  return (
    <section className={panel} aria-label="Notifications">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold tracking-tight">Notifications</h2>
          {unread > 0 && (
            <span className="rounded-full bg-volt px-2.5 py-0.5 text-xs font-extrabold text-obsidian tabular-nums">
              {unread} unread
            </span>
          )}
        </div>
        {unread > 0 && (
          <form action={markAllRead}>
            <button
              type="submit"
              className="rounded-lg border border-navy/20 px-3 py-1.5 text-xs font-bold text-navy hover:border-navy"
            >
              Mark all read
            </button>
          </form>
        )}
      </div>

      {!items.length ? (
        <p className="mt-3 text-sm text-slate-600">
          No notifications yet. Instant booking confirmations and updates will appear here.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-navy/10">
          {items.map((n) => (
            <li
              key={n.id}
              className={
                "flex flex-wrap items-start justify-between gap-3 py-3 text-sm " +
                (!n.read_at ? "font-medium" : "opacity-80")
              }
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold text-navy">
                  {!n.read_at && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-emerald-aa align-middle" aria-label="Unread" />
                  )}
                  {n.href ? (
                    <Link href={n.href} prefetch={false} className="hover:underline">
                      {n.title}
                    </Link>
                  ) : (
                    n.title
                  )}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{n.body}</p>
                <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                  {timeFmt.format(new Date(n.created_at))} PKT
                </p>
              </div>
              {!n.read_at && (
                <form action={markRead}>
                  <input type="hidden" name="id" value={n.id} />
                  <button
                    type="submit"
                    className="rounded-lg border border-navy/15 px-2.5 py-1 text-[11px] font-bold text-navy hover:border-navy"
                  >
                    Mark read
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
