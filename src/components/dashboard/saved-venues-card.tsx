import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAccount } from "../../lib/auth/access";
import { today } from "../../lib/availability/time";
import { panel } from "../calendar";

async function removeFavorite(form: FormData) {
  "use server";
  const venueId = String(form.get("venueId") ?? "");
  if (!venueId) return;
  const { supabase } = await requireAccount("account", "/account");
  await supabase.rpc("toggle_favorite_venue", { p_venue: venueId });
  revalidatePath("/account");
}

export default async function SavedVenuesCard() {
  const { user, supabase } = await requireAccount("account", "/account");
  const { data, error } = await supabase
    .from("favorite_venues")
    .select("venue_id, venues(id, name, area, is_demo)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(12);

  if (error || !Array.isArray(data)) return null;
  const now = today();
  const rows = (data as Array<{
    venue_id: string;
    venues: { id: string; name: string; area: string; is_demo?: boolean } | Array<{ id: string; name: string; area: string; is_demo?: boolean }> | null;
  }>).map((r) => ({
    venue_id: r.venue_id,
    venues: Array.isArray(r.venues) ? (r.venues[0] ?? null) : r.venues,
  }));

  return (
    <section className={panel} aria-label="Saved venues">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold tracking-tight">Saved venues</h2>
        <Link href="/venues" className="text-xs font-bold underline underline-offset-4">
          Explore venues
        </Link>
      </div>
      {!rows.length ? (
        <p className="mt-3 text-sm text-slate-600">
          No saved venues yet. Save your favourite Lahore venues from the directory to jump straight into booking.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-navy/10">
          {rows.map((r) => {
            if (!r.venues) return null;
            return (
              <li key={r.venue_id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <Link
                    href={`/venues?venue=${encodeURIComponent(r.venues.id)}&date=${now}`}
                    prefetch={false}
                    className="font-bold text-navy hover:underline"
                  >
                    {r.venues.name}
                  </Link>
                  <p className="text-xs text-slate-600">
                    {r.venues.area} {r.venues.is_demo ? "· Demo venue" : "· Participating venue"}
                  </p>
                </div>
                <form action={removeFavorite}>
                  <input type="hidden" name="venueId" value={r.venue_id} />
                  <button
                    type="submit"
                    aria-label={`Remove ${r.venues.name} from saved venues`}
                    className="rounded-lg border border-navy/15 px-2.5 py-1 text-xs font-bold text-navy hover:border-navy"
                  >
                    Remove
                  </button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
