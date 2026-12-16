"use server";

import { redirect } from "next/navigation";
import { loginTarget } from "../bookings/links";
import { serverClient } from "../supabase/server";

async function authClient() {
  const client = await serverClient({ writable: true });
  if (!client) redirect("/login");
  return client.auth;
}

function credentials(form: FormData) {
  return {
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("password") ?? ""),
  };
}

function destination(form: FormData) {
  const next = form.get("next");
  const target = loginTarget(next);
  const query = target === "/account" ? "" : "next=" + encodeURIComponent(String(next));
  return { target, query, suffix: query ? "&" + query : "" };
}

export async function register(form: FormData) {
  const { target, query, suffix } = destination(form);
  const { email, password } = credentials(form);
  if (!email || password.length < 8) redirect("/register?error=invalid" + suffix);

  const auth = await authClient();
  const { data, error } = await auth.signUp({ email, password });
  if (error) redirect("/register?error=signup" + suffix);
  if (!data.session) redirect(query ? "/auth/confirm?" + query : "/auth/confirm");
  redirect(target);
}

export async function confirmEmail(form: FormData) {
  const { target, suffix } = destination(form);
  const invalid = "/auth/confirm?error=code" + suffix;
  const email = String(form.get("email") ?? "").trim();
  const token = String(form.get("token") ?? "").trim();
  if (!email || !/^\d{6,10}$/.test(token)) redirect(invalid);

  const auth = await authClient();
  const { data, error } = await auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.session) redirect(invalid);
  redirect(target);
}

export async function signIn(form: FormData) {
  const auth = await authClient();
  const { target, suffix } = destination(form);
  const { data, error } = await auth.signInWithPassword(credentials(form));
  if (error || !data.session) {
    redirect("/login?error=login" + suffix);
  }
  redirect(target);
}

export async function signOut() {
  const auth = await authClient();
  const { error } = await auth.signOut({ scope: "local" });
  if (error) redirect("/account?error=logout");
  redirect("/login?signedOut=1");
}
