import { redirect } from "next/navigation";
import AuthFrame from "../../../components/auth-frame";
import { serverClient } from "../../../lib/supabase/server";
import { updatePassword } from "../../../lib/auth/actions";
export const metadata = { title: "Change password | PlaySlot" };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const db = await serverClient();
  if (!db || !(await db.auth.getUser()).data.user) redirect("/auth/recover?error=session");
  const { error } = await searchParams;
  const field = "mt-2 w-full rounded-xl border border-navy/25 px-4 py-3";
  return <AuthFrame title="Choose a new password" subtitle="Use at least eight characters.">
    {error && <p role="alert" className="text-red-800">Check that both passwords match and meet the requirements.</p>}
    <form action={updatePassword} className="space-y-4">
      <label className="block">New password<input name="password" type="password" minLength={8} required autoComplete="new-password" className={field} /></label>
      <label className="block">Confirm password<input name="confirmPassword" type="password" minLength={8} required autoComplete="new-password" className={field} /></label>
      <button className="w-full rounded-full bg-lime px-4 py-3 font-bold">Save password</button>
    </form>
  </AuthFrame>;
}
