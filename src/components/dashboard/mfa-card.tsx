"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  disableMfa,
  startMfaEnrollment,
  verifyMfaEnrollment,
  verifyMfaSession,
} from "../../lib/auth/mfa";

const field = "mt-1 block min-h-12 w-full rounded-xl border border-navy/20 bg-white px-3 text-base font-normal text-navy";
const primary = "rounded-full bg-lime px-5 py-3 font-bold text-navy hover:bg-[#a9d943]";

export function MfaVerifyForm({ returnTo = "/admin" }: { returnTo?: string }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await verifyMfaSession(code, returnTo);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-950">
          {error}
        </p>
      )}
      <label className="block text-sm font-bold">
        6-digit authenticator code
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          required
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="123456"
          className={field + " tracking-widest tabular-nums"}
        />
      </label>
      <button disabled={busy || code.length !== 6} className={primary + " disabled:opacity-60"}>
        {busy ? "Verifying…" : "Verify 2FA code"}
      </button>
    </form>
  );
}

export default function MfaCard({
  factorId,
  currentLevel,
  nextLevel,
  isStaff,
}: {
  factorId: string | null;
  currentLevel: string | null;
  nextLevel: string | null;
  isStaff: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<{ factorId: string; qrCode: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const enrolled = !!factorId;
  const verifiedNow = enrolled && currentLevel === "aal2";
  const needsStepUp = enrolled && nextLevel === "aal2" && currentLevel !== "aal2";

  async function handleStart() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await startMfaEnrollment();
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPending({ factorId: res.factorId, qrCode: res.qrCode, secret: res.secret });
  }

  async function handleConfirmEnroll(e: FormEvent) {
    e.preventDefault();
    if (!pending || busy) return;
    setBusy(true);
    setError(null);
    const res = await verifyMfaEnrollment(pending.factorId, code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPending(null);
    setCode("");
    setNotice("Two-factor authentication is now enabled and active on this session.");
    router.refresh();
  }

  async function handleDisable(e: FormEvent) {
    e.preventDefault();
    if (!factorId || !confirmRemove || busy) return;
    setBusy(true);
    setError(null);
    const res = await disableMfa(factorId);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setConfirmRemove(false);
    setNotice("Two-factor authentication has been disabled.");
    router.refresh();
  }

  return (
    <div id="mfa" className="mt-6 scroll-mt-6 border-t border-navy/10 pt-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold">Two-factor authentication (2FA)</h3>
        <span
          className={
            "rounded-full px-3 py-1 text-xs font-bold " +
            (verifiedNow
              ? "bg-lime/60 text-navy"
              : needsStepUp
                ? "bg-amber-100 text-amber-950"
                : "bg-ice text-slate-700")
          }
        >
          {verifiedNow ? "Active (AAL2)" : needsStepUp ? "Code required" : "Not enabled"}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-slate-600">
        {isStaff
          ? "Protect your admin and reviewer account with a 6-digit authenticator app code (Google Authenticator, Authy, or 1Password). Once enabled, /admin requires a verified 2FA code."
          : "Add a 6-digit authenticator app code for extra account security."}
      </p>

      {notice && (
        <p role="status" className="rounded-xl border border-lime bg-lime/25 p-3 text-sm font-semibold text-navy">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-950">
          {error}
        </p>
      )}

      {!enrolled && !pending && (
        <button type="button" disabled={busy} onClick={handleStart} className={primary + " text-sm disabled:opacity-60"}>
          {busy ? "Preparing QR code…" : "Enable authenticator app (2FA)"}
        </button>
      )}

      {pending && (
        <form onSubmit={handleConfirmEnroll} className="space-y-3 rounded-2xl border border-navy/15 bg-ice p-4">
          <p className="text-sm font-bold">1. Scan this QR code in your authenticator app</p>
          <div className="inline-block rounded-2xl bg-white p-3">
            <img src={pending.qrCode} alt="Authenticator app setup QR code" width={180} height={180} />
          </div>
          <details className="text-xs text-slate-600">
            <summary className="cursor-pointer font-bold">Can&apos;t scan? Enter setup key manually</summary>
            <p className="mt-2 break-all rounded-lg bg-white p-2 font-mono text-navy">{pending.secret}</p>
          </details>
          <label className="block text-sm font-bold">
            2. Enter the 6-digit code to finish setup
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="123456"
              className={field + " tracking-widest tabular-nums"}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button disabled={busy || code.length !== 6} className={primary + " text-sm disabled:opacity-60"}>
              {busy ? "Verifying…" : "Confirm and enable 2FA"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPending(null);
                setCode("");
                setError(null);
              }}
              className="text-sm font-bold underline"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {needsStepUp && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <p className="mb-3 text-sm font-semibold text-amber-950">
            Verify your 2FA code to unlock high-privilege actions for this session.
          </p>
          <MfaVerifyForm returnTo="/account" />
        </div>
      )}

      {verifiedNow && (
        <details className="rounded-xl border border-navy/10 bg-ice/70 p-3 text-sm">
          <summary className="cursor-pointer font-bold text-slate-700">Disable 2FA</summary>
          <form onSubmit={handleDisable} className="mt-3 space-y-2">
            <label className="flex items-start gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={confirmRemove}
                onChange={(e) => setConfirmRemove(e.target.checked)}
                className="mt-0.5 size-4 shrink-0"
              />
              <span>I understand disabling 2FA lowers protection on this account.</span>
            </label>
            <button
              disabled={!confirmRemove || busy}
              className="rounded-full bg-red-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {busy ? "Disabling…" : "Confirm disable 2FA"}
            </button>
          </form>
        </details>
      )}
    </div>
  );
}
