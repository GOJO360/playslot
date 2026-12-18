import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/auth/access";
import { sports } from "../../lib/availability/proximity";
import { field, primary, panel } from "../../components/calendar";
import { uuid } from "../../lib/bookings/links";

export const metadata = { title: "List your venue | PlaySlot" };

async function submit(form: FormData) {
  "use server";
  const { supabase } = await requireAccount("account", "/list-venue");
  const read = (key: string) => String(form.get(key) ?? "").trim().replace(/\s+/g, " ");
  const name = read("name"), area = read("area"), address = read("address"), sport = read("sport");
  if (name.length < 2 || name.length > 80 || area.length < 2 || area.length > 60 ||
      address.length < 6 || address.length > 180 || !sports.includes(sport)) redirect("/list-venue?error=invalid");
  const { error } = await supabase.from("owner_requests").insert({ name, area, address, sport });
  redirect(error && error.code !== "23505" ? "/list-venue?error=save" : "/list-venue");
}

async function respond(form: FormData) {
  "use server";
  const { supabase } = await requireAccount("account", "/list-venue");
  const application = String(form.get("id") ?? "");
  const note = String(form.get("note") ?? "").trim().replace(/\s+/g, " ");
  if (!uuid(application) || note.length < 3 || note.length > 500) redirect("/list-venue?error=invalid");
  const { error } = await supabase.rpc("respond_owner_request", { application, note });
  redirect(error ? "/list-venue?error=save" : "/list-venue?sent=1");
}

export default async function ListVenue({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { supabase, user } = await requireAccount("account", "/list-venue");
  const { error, sent } = await searchParams;
  const result = await supabase
    .from("owner_requests")
    .select("id,name,area,sport,status,review_note,evidence_note")
    .eq("applicant", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const hasOpen = result.data?.some(r => r.status === "pending" || r.status === "info_requested");
  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-8 text-navy">
      <Link href="/venues" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">← Browse venues</Link>
      <h1 className="text-4xl font-bold tracking-tight">List your venue</h1>
      <p className="text-sm leading-relaxed text-slate-700">
        Tell us about your Lahore sports venue. A platform reviewer checks ownership independently using your confirmed account email before granting management access for new courts, prices, and times.
      </p>
      {sent === "1" && (
        <p role="status" className="rounded-2xl border border-lime bg-lime/30 p-4 text-sm font-semibold">
          Details submitted. Your application is back in the review queue.
        </p>
      )}
      {(result.error || error) && (
        <p role="alert" className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-950">
          We couldn&apos;t process the listing. Check the details and try again.
        </p>
      )}
      {result.data?.map(r => (
        <section className={panel + " space-y-3 [overflow-wrap:anywhere]"} key={r.id}>
          <h2 className="text-xl font-bold">{r.name}</h2>
          <p className="text-sm text-slate-600">{r.area} · {r.sport}</p>
          {r.status === "approved" ? (
            <Link href="/manager" className="inline-block font-bold underline underline-offset-4">
              Approved · Manage courts →
            </Link>
          ) : r.status === "info_requested" ? (
            <div className="space-y-3">
              <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">
                More details requested{r.review_note ? ": " + r.review_note : "."}
              </p>
              <form action={respond} className="space-y-3">
                <input type="hidden" name="id" value={r.id} />
                <label className="block text-sm font-bold">
                  Verification details (do not share CNIC or personal ID documents)
                  <textarea
                    name="note"
                    required
                    minLength={3}
                    maxLength={500}
                    rows={3}
                    placeholder="Share your venue website, social page, or publicly listed business phone."
                    className={field + " py-2"}
                  />
                </label>
                <button className={primary}>Submit details for review</button>
              </form>
            </div>
          ) : r.status === "pending" ? (
            <div className="space-y-1 text-sm">
              <p role="status" className="font-semibold">Awaiting ownership review. You can check progress here.</p>
              {r.evidence_note && <p className="text-slate-600">Submitted note: {r.evidence_note}</p>}
            </div>
          ) : (
            <div className="space-y-1 text-sm">
              <p role="status" className="font-semibold text-rose-900">
                Declined. Check your details before applying again.
              </p>
              {r.review_note && <p className="text-slate-700">Reviewer note: {r.review_note}</p>}
            </div>
          )}
        </section>
      ))}
      {!hasOpen && !result.error && (
        <form action={submit} className={panel + " space-y-4"}>
          {([["name", "Venue name", 2, 80], ["area", "Lahore area", 2, 60], ["address", "Street address and landmark", 6, 180]] as const).map(([key, label, min, max]) => (
            <label key={key} className="block text-sm font-bold">
              {label}
              <input required name={key} minLength={min} maxLength={max} className={field} />
            </label>
          ))}
          <label className="block text-sm font-bold">
            Main sport
            <select className={field} required name="sport" defaultValue="">
              <option value="" disabled>Choose sport</option>
              {sports.map(s => <option key={s}>{s}</option>)}
            </select>
          </label>
          <button className={primary}>Submit for review</button>
        </form>
      )}
    </main>
  );
}
