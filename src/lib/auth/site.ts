import "server-only";

export function siteOrigin() {
  return new URL(process.env.APP_URL || (process.env.VERCEL === "1"
    ? "https://playslot-ten.vercel.app" : "http://localhost:3000")).origin;
}

export function callbackUrl(target: string, recovery = false) {
  const url = new URL("/auth/callback", siteOrigin());
  if (recovery) url.searchParams.set("recovery", "1");
  else if (target !== "/account") url.searchParams.set("next", target === "/manager" ? "manager" : target);
  return url.toString();
}
