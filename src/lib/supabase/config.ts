export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  return {
    url,
    key,
    // All authentication happens on the server. Browser scripts need no tokens.
    cookieOptions: { httpOnly: true, secure: process.env.VERCEL === "1" || process.env.APP_URL?.startsWith("https://") === true, sameSite: "lax" as const, path: "/" },
  };
}
