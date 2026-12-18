import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/auth/access";
import { sports } from "../../lib/availability/proximity";
import { field, primary, panel } from "../../components/calendar";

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

export default async function ListVenue({searchParams}: {searchParams: Promise<{error?:string}>}) {
  const {supabase,user} = await requireAccount("account", "/list-venue");
  const {error} = await searchParams;
  const result = await supabase.from("owner_requests").select("id,name,area,sport,status")
    .eq("applicant",user.id).order("created_at",{ascending:false}).limit(10);
  const pending = result.data?.some(r => r.status === "pending");
  return <main className="mx-auto max-w-xl space-y-5 px-4 py-8 text-navy">
    <Link href="/venues" className="font-bold underline">Browse venues</Link>
    <h1 className="text-4xl font-bold">List your venue</h1>
    <p>Tell us about your Lahore sports venue. We’ll use your account email to verify ownership before you can publish courts, prices and times.</p>
    {result.error || error ? <p role="alert">We couldn’t process the listing. Check the details and try again.</p> : null}
    {result.data?.map(r => <section className={panel} key={r.id}>
      <h2 className="break-words text-xl font-bold">{r.name}</h2>
      <p>{r.area} · {r.sport}</p>
      {r.status === "approved" ? <Link href="/manager" className="font-bold underline">Approved · Manage courts</Link> :
       <p role="status">{r.status === "pending" ? "Awaiting ownership review. You can check progress here." : "Declined. Check your details before applying again."}</p>}
    </section>)}
    {!pending && !result.error && <form action={submit} className={panel+" space-y-4"}>
      {([["name","Venue name",2,80],["area","Lahore area",2,60],["address","Street address and landmark",6,180]] as const).map(([key,label,min,max]) =>
        <label key={key} className="block font-bold">{label}<input required name={key} minLength={min} maxLength={max} className={field}/></label>)}
      <label className="block font-bold">Main sport<select className={field} required name="sport" defaultValue=""><option value="" disabled>Choose sport</option>{sports.map(s=><option key={s}>{s}</option>)}</select></label>
      <button className={primary}>Submit for review</button>
    </form>}
  </main>;
}
