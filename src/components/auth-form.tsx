import Link from "next/link";
import { confirmEmail, register, signIn } from "../lib/auth/actions";
import { supabaseConfig } from "../lib/supabase/config";
import AuthFrame from "./auth-frame";

const forms = {
  login: {
    title: "Sign in",
    subtitle: "Use your PlaySlot email and password.",
    button: "Sign in",
    error: "We couldn’t sign you in. Check your details and confirm your email if needed.",
    action: signIn,
  },
  register: {
    title: "Create account",
    subtitle: "Join PlaySlot as a player.",
    button: "Create account",
    error: "We couldn’t create your account. Check your email and password, or try signing in.",
    action: register,
  },
  confirm: {
    title: "Check your email",
    subtitle: "Enter the email you registered with and the code from your PlaySlot email.",
    button: "Confirm email",
    error: "That code is invalid or expired. Check your email and try again.",
    action: confirmEmail,
  },
};

const field = "mt-2 w-full rounded-xl border border-navy/25 bg-white px-4 py-3 font-normal";
const link = "font-bold underline underline-offset-4";

export type AuthPageProps = {
  searchParams: Promise<{ next?: string; error?: string; signedOut?: string }>;
};

export default async function AuthForm({ mode, searchParams }: AuthPageProps & {
  mode: keyof typeof forms;
}) {
  const { next, error, signedOut } = await searchParams;
  const form = forms[mode];
  const login = mode === "login";
  const manager = login && next === "manager";
  const suffix = next ? "?next=" + encodeURIComponent(next) : "";
  const configured = Boolean(supabaseConfig());

  return (
    <AuthFrame title={form.title} subtitle={manager ? "Sign in to view your assigned venues." : form.subtitle}>
      {!configured ? (
        <p role="alert">Sign-in is unavailable. Configure the development Supabase URL and publishable key in .env.local.</p>
      ) : (
        <form action={form.action} className="space-y-5">
          {error && <p role="alert" className="text-sm text-red-800">{form.error}</p>}
          {login && signedOut === "1" && <p role="status">You’re signed out.</p>}
          {next && <input type="hidden" name="next" value={next} />}
          <label className="block font-semibold">
            Email
            <input className={field} name="email" type="email" autoComplete="email" required />
          </label>
          {mode === "confirm" ? (
            <label className="block font-semibold">
              Confirmation code
              <input className={field} name="token" inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9]{6,10}" required />
            </label>
          ) : (
            <label className="block font-semibold">
              Password
              <input className={field} name="password" type="password" required
                autoComplete={login ? "current-password" : "new-password"} minLength={login ? 1 : 8} />
              {!login && <span className="mt-2 block text-sm font-normal text-slate-600">Use at least 8 characters.</span>}
            </label>
          )}
          <button className="w-full rounded-full bg-lime px-5 py-3 font-bold hover:bg-navy hover:text-white">
            {form.button}
          </button>
        </form>
      )}
      <div className="space-y-3 text-center text-sm">
        {login ? (
          <>
            <p>New to PlaySlot? <Link className={link} href={"/register" + suffix}>Create account</Link></p>
            <p><Link className={link} href={"/auth/confirm" + suffix}>I have a confirmation code</Link></p>
          </>
        ) : <Link className={link} href={"/login" + suffix}>Back to sign in</Link>}
      </div>
    </AuthFrame>
  );
}
