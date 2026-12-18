import { NextResponse } from "next/server";
import { serverClient } from "../../../lib/supabase/server";
import { siteOrigin } from "../../../lib/auth/site";
import { loginTarget } from "../../../lib/bookings/links";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const recovery = params.get("recovery") === "1";
  const code = params.get("code");
  const db = await serverClient({ writable: true });
  const result = code && db ? await db.auth.exchangeCodeForSession(code) : null;
  const path = result?.data.session && !result.error
    ? recovery ? "/auth/reset" : loginTarget(params.get("next"))
    : recovery ? "/auth/recover?error=code" : "/auth/confirm?error=link";
  const response = NextResponse.redirect(new URL(path, siteOrigin()));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
