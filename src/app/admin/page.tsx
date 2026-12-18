import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccount } from "../../lib/auth/access";
import { primary, panel } from "../../components/calendar";

const checks = ["Location and photos match", "Called an independently published business number",
  "Confirmed authority to manage bookings", "Checked for duplicate venues"];
type Application = {
  id:string; name:string; area:string; address:string; sport:string;
  email:string; possible_duplicate:boolean; own_request:boolean;
};

async function reviewer() {
  const {supabase} = await requireAccount("account", "/admin");
  const access = await supabase.rpc("can_review");
  if (access.error || access.data !== true) redirect("/account?access=review");
  return supabase;
}

async function decide(form:FormData) {
  "use server";
  const db = await reviewer();
  const application = String(form.get("id"));
  const outcome = form.get("outcome");
  const verified = checks.every((_,i)=>form.get("check"+i)==="yes");
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(application) ||
      (outcome!=="declined" && !(outcome==="approved" && verified))) redirect("/admin?notice=invalid");
  const {error} = await db.rpc("decide_owner",{application,outcome,verified});
  redirect(error ? "/admin?notice=failed" : "/admin?notice="+outcome);
}

export default async function Admin({searchParams}:{searchParams:Promise<{notice?:string}>}) {
  const db = await reviewer();
  const {data,error} = await db.rpc("owner_queue");
  const {notice} = await searchParams;
  const rows:Application[] = data ?? [];
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-navy">
    <Link href="/account" className="font-bold underline">My account</Link>
    <h1 className="text-3xl font-bold">Venue applications</h1>
    <p>Oldest 100 requests first. Ask applicants privately for evidence. Verify the business independently.</p>
    {notice && <p role="status" className={panel}>{notice==="approved" ? "Approved. The owner can now manage this venue." :
      notice==="declined" ? "Application declined." : notice==="invalid" ? "Complete all four checks before approval." :
      "Decision failed. Check for duplicates, an unconfirmed account or an earlier decision."}</p>}
    {error ? <p role="alert">Unable to load applications. Refresh to retry.</p> :
      !rows.length && <p className={panel}>No applications are waiting for review.</p>}
    {rows.map(r=>{
      const q=encodeURIComponent([r.name,r.address,r.area,"Lahore"].join(", "));
      return <section key={r.id} className={panel+" space-y-3 [overflow-wrap:anywhere]"}>
        <h2 className="text-xl font-bold">{r.name}</h2>
        <p>{r.sport} · {r.area}<br/>{r.address}</p>
        <p>Applicant · {r.email}</p>
        <div className="flex flex-wrap gap-5 font-bold underline">
          <a href={"https://www.google.com/maps/search/?api=1&query="+q} target="_blank" rel="noreferrer">Check map</a>
          <a href={"https://www.google.com/search?q="+q} target="_blank" rel="noreferrer">Find business contact</a>
        </div>
        {r.possible_duplicate && <p className="bg-amber-100 p-3">Possible existing venue. Investigate separately.</p>}
        {r.own_request ? <p>Another reviewer must decide your application.</p> :
        <form action={decide} className="space-y-3">
          <input type="hidden" name="id" value={r.id}/>
          {!r.possible_duplicate && checks.map((label,i)=><label key={label} className="flex items-start gap-3 py-1">
            <input type="checkbox" name={"check"+i} value="yes" className="mt-1 size-4 shrink-0"/>{label}</label>)}
          {!r.possible_duplicate && <button name="outcome" value="approved" className={primary}>Approve and activate</button>}
          <details><summary className="cursor-pointer font-bold">Decline application</summary>
            <button name="outcome" value="declined" className="p-2 font-bold text-red-800 underline">Confirm rejection</button>
          </details>
        </form>}
      </section>;
    })}
  </main>;
}
