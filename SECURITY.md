# Security Policy — PlaySlot

## Reporting a Vulnerability
Do not open public issues for security vulnerabilities. Report privately to the repository owner (`GOJO360`) with reproduction steps and affected route/RPC names. Never share passwords, API keys, or session tokens.

## Implemented Security Controls

| Control | Implementation |
| --- | --- |
| **Authentication & Sessions** | Supabase Auth PKCE with `httpOnly`, `sameSite: "lax"`, `secure` cookies (`src/lib/supabase/config.ts`); `getUser()` re-verified server-side in `requireAccount()`. |
| **Password Recovery & Session Revocation** | `updatePassword()` calls `auth.signOut({ scope: "others" })` after changing the password. |
| **Super Admin MFA (App + DB)** | TOTP MFA enrollment at `/account#mfa`. Both Server Actions **and** PostgreSQL RPCs (`platform_change`, `decide_owner_v2`, `set_venue_instant_booking`, `set_venue_partner_verified`) enforce `public.is_aal2()`. |
| **Final Super Admin Protection** | `trg_protect_last_platform_admin` (`BEFORE DELETE` with `pg_advisory_xact_lock`) blocks deletion of the last Super Admin. |
| **Partnership & Booking Eligibility** | `venues.partner_verified` and `venues.instant_booking_enabled` both default to `false`. `request_booking()` rejects disabled or unverified non-demo venues (`instant_booking_disabled` / `partnership_unverified`). Revoking partnership auto-disables Instant Booking. |
| **Atomic Booking & Anti-Double-Booking** | `lock_booking_slots()` acquires ordered `FOR UPDATE` row locks across all consecutive 30-minute slots; price recomputed server-side (`price_changed`). |
| **Strict Idempotency** | Exact `submission_key` replay returns existing ID; overlapping booking with a different key raises `overlap_existing`. |
| **Row-Level Security (RLS)** | Enabled on `profiles`, `venues`, `venue_memberships`, `owner_requests`, `ai_usage`, `notifications`, `favorite_venues`, `platform_admins`, `platform_events`. |
| **AI Rate Limits & Refund Protection** | Atomic DB quota (`consume_ai_search()`, 20/day Karachi time). `refund_ai_search_for_user()` is revoked from `anon`/`authenticated` (`service_role` only). |
| **CSRF & Input Validation** | `Sec-Fetch-Site` + `Origin` host validation on `POST /api/ai/search`; strict JSON schema validation; control-char (`\p{C}`) and duplicate `FormData` key rejection in admin actions. |
| **Security Headers** | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy-Report-Only`, and `X-Robots-Tag: noindex` on private routes. |
| **Credential Hygiene** | Zero `service_role` keys in Vercel/client bundles; `.env.local` excluded via `.gitignore`; clean `git archive` source exports verified free of secrets. |

## Known Limitations / Controls Not Yet Exhaustively Tested
- `Content-Security-Policy` currently runs in `Report-Only` mode.
- Automated independent-session PostgreSQL concurrency & Playwright E2E suites are not yet wired into GitHub Actions (verified via rolled-back live staging SQL matrices and manual checks).
- Free Supabase Auth mailer is rate-limited; custom SMTP is recommended before public commercial registration volume.
