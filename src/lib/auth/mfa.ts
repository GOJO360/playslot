"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { serverClient } from "../supabase/server";
import { loginTarget, uuid } from "../bookings/links";

export type MfaEnrollResult =
  | { ok: true; factorId: string; qrCode: string; secret: string }
  | { ok: false; error: string };

export type MfaActionResult = { ok: true } | { ok: false; error: string };

export async function startMfaEnrollment(): Promise<MfaEnrollResult> {
  const supabase = await serverClient({ writable: true });
  if (!supabase) return { ok: false, error: "Authentication service is unavailable." };

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) return { ok: false, error: "Please sign in again to enable 2FA." };

  const listed = await supabase.auth.mfa.listFactors();
  if (listed.error) return { ok: false, error: "Could not read existing 2FA factors." };

  if (listed.data.totp.length > 0) {
    return { ok: false, error: "An authenticator app is already enabled on this account." };
  }

  // Clean up any abandoned unverified TOTP factors so re-enrolling succeeds cleanly.
  for (const factor of listed.data.all) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const enrolled = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "PlaySlot Authenticator",
  });
  if (enrolled.error || !enrolled.data) {
    return { ok: false, error: enrolled.error?.message || "Could not start 2FA setup. Ensure TOTP MFA is enabled in Supabase Auth." };
  }

  return {
    ok: true,
    factorId: enrolled.data.id,
    qrCode: enrolled.data.totp.qr_code,
    secret: enrolled.data.totp.secret,
  };
}

export async function verifyMfaEnrollment(factorId: string, rawCode: string): Promise<MfaActionResult> {
  const code = rawCode.trim();
  if (!uuid(factorId) || !/^\d{6}$/.test(code)) {
    return { ok: false, error: "Enter the 6-digit numeric code from your authenticator app." };
  }

  const supabase = await serverClient({ writable: true });
  if (!supabase) return { ok: false, error: "Authentication service is unavailable." };

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) return { ok: false, error: "Please sign in again." };

  const verified = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (verified.error) {
    return { ok: false, error: "Invalid or expired code. Wait for the next 6-digit code and try again." };
  }

  revalidatePath("/account");
  revalidatePath("/admin");
  return { ok: true };
}

export async function verifyMfaSession(rawCode: string, returnTo?: string): Promise<MfaActionResult> {
  const code = rawCode.trim();
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, error: "Enter the 6-digit numeric code from your authenticator app." };
  }

  const supabase = await serverClient({ writable: true });
  if (!supabase) return { ok: false, error: "Authentication service is unavailable." };

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) return { ok: false, error: "Please sign in again." };

  const listed = await supabase.auth.mfa.listFactors();
  const factor = listed.data?.totp[0];
  if (listed.error || !factor) {
    return { ok: false, error: "No active authenticator app found for this account." };
  }

  const verified = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (verified.error) {
    return { ok: false, error: "Incorrect code. Check your authenticator app and try again." };
  }

  revalidatePath("/account");
  revalidatePath("/admin");
  if (returnTo) redirect(loginTarget(returnTo));
  return { ok: true };
}

export async function disableMfa(factorId: string): Promise<MfaActionResult> {
  if (!uuid(factorId)) return { ok: false, error: "Invalid 2FA factor." };

  const supabase = await serverClient({ writable: true });
  if (!supabase) return { ok: false, error: "Authentication service is unavailable." };

  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) return { ok: false, error: "Please sign in again." };

  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.error || aal.data?.currentLevel !== "aal2") {
    return { ok: false, error: "Verify your 6-digit code in this session before disabling 2FA." };
  }

  const removed = await supabase.auth.mfa.unenroll({ factorId });
  if (removed.error) {
    return { ok: false, error: "Could not disable 2FA right now. Try again." };
  }

  revalidatePath("/account");
  revalidatePath("/admin");
  return { ok: true };
}
