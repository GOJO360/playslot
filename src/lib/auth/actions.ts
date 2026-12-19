"use server";

import { redirect } from "next/navigation";
import { loginTarget } from "../bookings/links";
import { serverClient } from "../supabase/server";
import { callbackUrl } from "./site";

async function authClient() {
  const client = await serverClient({ writable: true });
  if (!client) redirect("/login?error=unavailable");
  return client.auth;
}

function emailValue(form: FormData) {
  return String(form.get("email") ?? "").trim().toLowerCase();
}

function validEmail(email: string) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function passwordValue(form: FormData) {
  return String(form.get("password") ?? "");
}

function validPassword(password: string) {
  return password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72;
}

function destination(form: FormData) {
  const target = loginTarget(form.get("next"));
  const next = target === "/manager" ? "manager" : target;
  const suffix = target === "/account" ? "" : "&next=" + encodeURIComponent(next);
  return { target, suffix };
}

function errorCode(error: { code?: string; status?: number } | null, fallback: string) {
  if (error?.status === 429 || error?.code === "over_email_send_rate_limit") return "rate";
  if (error?.code === "email_address_not_authorized" || error?.code === "email_address_invalid") return "email";
  return fallback;
}

export async function register(form: FormData) {
  const { target, suffix } = destination(form);
  const email = emailValue(form), password = passwordValue(form);
  if (!validEmail(email) || !validPassword(password)) redirect("/register?error=invalid" + suffix);
  const auth = await authClient();
  const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl(target) } });
  if (error) redirect("/register?error=" + errorCode(error, "signup") + suffix);
  if (!data.session) redirect("/auth/confirm?sent=1" + suffix);
  redirect(target);
}

export async function resendConfirmation(form: FormData) {
  const { target, suffix } = destination(form);
  const email = emailValue(form);
  if (!validEmail(email)) redirect("/auth/confirm?error=invalid" + suffix);
  const auth = await authClient();
  const { error } = await auth.resend({ type: "signup", email, options: { emailRedirectTo: callbackUrl(target) } });
  if (error) redirect("/auth/confirm?error=" + errorCode(error, "resend") + suffix);
  redirect("/auth/confirm?sent=1" + suffix);
}

export async function confirmEmail(form: FormData) {
  const { target, suffix } = destination(form);
  const invalid = "/auth/confirm?error=code" + suffix;
  const email = emailValue(form), token = String(form.get("token") ?? "").trim();
  if (!validEmail(email) || !/^\d{6,10}$/.test(token)) redirect(invalid);
  const auth = await authClient();
  const { data, error } = await auth.verifyOtp({ email, token, type: "email" });
  if (error || !data.session) redirect(invalid);
  redirect(target);
}

export async function signIn(form: FormData) {
  const { target, suffix } = destination(form);
  const email = emailValue(form), password = passwordValue(form);
  if (!validEmail(email) || !password || Buffer.byteLength(password, "utf8") > 72) redirect("/login?error=login" + suffix);
  const auth = await authClient();
  const { data, error } = await auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") redirect("/auth/confirm?error=unconfirmed" + suffix);
  if (error || !data.session) redirect("/login?error=" + errorCode(error, "login") + suffix);
  redirect(target);
}

export async function requestRecovery(form: FormData) {
  const email = emailValue(form);
  if (!validEmail(email)) redirect("/auth/recover?error=invalid");
  const auth = await authClient();
  const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callbackUrl("/account", true) });
  if (error) redirect("/auth/recover?error=" + errorCode(error, "recover"));
  redirect("/auth/recover?sent=1");
}

export async function verifyRecovery(form: FormData) {
  const email = emailValue(form), token = String(form.get("token") ?? "").trim();
  if (!validEmail(email) || !/^\d{6,10}$/.test(token)) redirect("/auth/recover?error=code");
  const auth = await authClient();
  const { data, error } = await auth.verifyOtp({ email, token, type: "recovery" });
  if (error || !data.session) redirect("/auth/recover?error=code");
  redirect("/auth/reset");
}

export async function updatePassword(form: FormData) {
  const password = passwordValue(form);
  if (!validPassword(password) || password !== form.get("confirmPassword")) redirect("/auth/reset?error=invalid");
  const auth = await authClient();
  const { data: { user }, error: identityError } = await auth.getUser();
  if (identityError || !user) redirect("/auth/recover?error=session");
  const { error } = await auth.updateUser({ password });
  if (error) redirect("/auth/reset?error=update");
  await auth.signOut({ scope: "others" });
  redirect("/account");
}

export async function signOut() {
  const auth = await authClient();
  const { error } = await auth.signOut({ scope: "local" });
  if (error) redirect("/account?error=logout");
  redirect("/login?signedOut=1");
}
