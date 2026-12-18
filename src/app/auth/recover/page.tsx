import Link from "next/link";
import AuthFrame from "../../../components/auth-frame";
import { requestRecovery, verifyRecovery } from "../../../lib/auth/actions";
export const metadata = { title: "Recover account | PlaySlot" };
const field = "mt-2 w-full rounded-xl border border-navy/25 bg-white px-4 py-3";
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { error, sent } = await searchParams;
  return <AuthFrame title="Recover your account" subtitle="Request a password reset link or code.">
    {sent && <p role="status">If the account is eligible, check your email for recovery instructions.</p>}
    {error && <p role="alert" className="text-red-800">{error === "rate" ? "Too many requests. Wait before trying again." : "Recovery could not be completed. Check the email or code, then try again."}</p>}
    <form action={requestRecovery} className="space-y-3">
      <label className="block">Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
      <button className="w-full rounded-full bg-lime px-4 py-3 font-bold">Send recovery email</button>
    </form>
    <form action={verifyRecovery} className="space-y-3 border-t pt-4">
      <p className="text-sm font-bold">Received a code?</p>
      <label className="block">Email<input name="email" type="email" required autoComplete="email" className={field} /></label>
      <label className="block">Recovery code<input name="token" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" required className={field} /></label>
      <button className="w-full rounded-full border px-4 py-3 font-bold">Verify code</button>
    </form>
    <Link href="/login" className="block text-center underline">Back to sign in</Link>
  </AuthFrame>;
}
