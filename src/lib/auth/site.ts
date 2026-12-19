import "server-only";

export function siteOrigin() {
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin;
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    return new URL("https://" + process.env.VERCEL_URL).origin;
  }
  return new URL(process.env.VERCEL === "1"
    ? "https://playslot-ten.vercel.app" : "http://localhost:3000").origin;
}

export function callbackUrl(target: string, recovery = false) {
  const url = new URL("/auth/callback", siteOrigin());
  if (recovery) url.searchParams.set("recovery", "1");
  else if (target !== "/account") url.searchParams.set("next", target === "/manager" ? "manager" : target);
  return url.toString();
}
