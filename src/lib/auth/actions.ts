"use server";

import { redirect } from "next/navigation";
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

export async function register(form: FormData) {
  const { email, password } = credentials(form);
  if (!email || password.length < 8) redirect("/register?error=invalid");

  const auth = await authClient();
  const { data, error } = await auth.signUp({ email, password });
  if (error) redirect("/register?error=signup");
  if (!data.session) redirect("/auth/confirm");
  redirect("/account");
}

export async function confirmEmail(form: FormData) {
  const email = String(form.get("email") ?? "").trim();
  const token = String(form.get("token") ?? "").trim();
  if (!email || !/^\d{6,10}$/.test(token)) redirect("/auth/confirm?error=code");

  const auth = await authClient();
  const { data, error } = await auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.session) redirect("/auth/confirm?error=code");
  redirect("/account");
}

export async function signIn(form: FormData) {
  const auth = await authClient();
  const manager = form.get("next") === "manager";
  const { data, error } = await auth.signInWithPassword(credentials(form));
  if (error || !data.session) {
    redirect(manager ? "/login?next=manager&error=login" : "/login?error=login");
  }
  redirect(manager ? "/manager" : "/account");
}

export async function signOut() {
  const auth = await authClient();
  const { error } = await auth.signOut({ scope: "local" });
  if (error) redirect("/account?error=logout");
  redirect("/login?signedOut=1");
}
