# Submission release notes — 18 December 2026 (PKT)

## Live demo
- [PlaySlot](https://playslot-ten.vercel.app/) | [Private GitHub](https://github.com/GOJO360/playslot)
- 21 real indoor/covered sports locations checked against operator or independent booking pages on 18 December 2026; 16 have source-published coordinates, five do not. This informational directory is separate from bookings; it does not claim a venue partnership, current rate, or availability.
- Source URL, coordinate source and date live in the [additive migration](../supabase/migrations/20261218000100_lahore_directory.sql). The representative image is original generated artwork, not a venue photo. No scraped venue photos or Google Maps records are stored. Google directions URLs use source-published coordinates or independently sourced name/address.
- Demo venue names, courts, rates and schedules are synthetic. Use them to demonstrate booking. A real venue listed in the directory cannot receive a PlaySlot booking request.

## Operator: hosted authentication
Use the existing confirmed evaluator player account. Share the password privately with the instructor, never in Git, a public report or a slide.
1. Supabase Auth URL Configuration: Site URL https://playslot-ten.vercel.app and allow https://playslot-ten.vercel.app/auth/callback**. APP_URL is the same origin. Leave email confirmations enabled.
2. Configure six-digit OTP (one hour expiry). The app accepts 6–10 numeric digits for account compatibility. Confirm/recovery links use PKCE and an allowlisted redirect. If a link opens in a different browser, use the code instead.
3. For public delivery configure custom SMTP in Supabase Auth > Emails > SMTP Settings. Required: verified From address (a verified domain/mailbox under operator control), sender name PlaySlot, SMTP host, port, username and password/API credential supplied by that provider. Paste privately in the dashboard; do not put them in app env, Git or chat. Use [confirmation](../supabase/templates/confirmation.html) and [recovery](../supabase/templates/recovery.html) HTML with matching subjects. The built-in SMTP is restricted; it is not suitable for public signup. On the hosted free plan template customization was rejected before custom SMTP was enabled. Do not disable confirmation to work around delivery.
4. Test a new authorized inbox: sign up, find verification code/link (inbox and spam), confirm, reload account, sign out, relogin, request recovery, use a fresh code, reset password. Confirm expiry, wrong-code and rate-limit messages; do not change the stable evaluator login.
5. Test both account roles and separate manager membership. Do not share the manager password unless instructor needs the manager demonstration.

## Security and boundaries
- Supabase Auth verifies session identity on the server. HttpOnly, SameSite=Lax, secure HTTPS cookies, server-side session refresh, private/no-store protected routes. Redirects reconstruct only known internal targets.
- Profiles, venue membership, calendar, bookings, usage and history use RLS plus limited grants and authenticated RPCs. Venue membership is checked in database operations. Public reads expose only published slots and the read-only directory.
- Approval locks booking and slots in consistent order, checks membership, status, price and availability, then allocates all blocks atomically. Cancellation releases its own allocations. Pending requests do not reserve inventory.
- AI schema validation and deterministic shared-window intersection; only database rows make booking links. 20 provider searches/player/Karachi day, atomic counter, bounded body and shared timeout, at most one transient fallback, no keys sent to client. Gemini primary and optional OpenAI backup. Search history stores validated constraints, outcome, model and prompt version, not raw teammate names/messages.
- Location is optional, retained in React state only, never included in prompts or saved history. Approximate straight-line distance for directory coordinates only. Unknown coordinates sort last; permission denial offers area selection. Real directory results do not establish time/budget fit.

## Venue owners and languages
Apply the owner_requests migration after the directory. Sign in and open /list-venue. A pending request is private to its applicant and does not grant access. An operator must check control of the business through an independent contact and check for duplicate venues. Use the Supabase SQL editor to run select public.accept_new_venue('REQUEST_UUID') for a verified new venue only. For rejection update the pending row to declined. Existing venues need separate manual ownership review. Approved owners use My venues to publish courts. Review and contact are manual.

Ask detects common Roman Urdu words and Urdu script locally. Translate replies changes search guidance, clarifications and result explanations without a second model request. Manual override handles short or mixed text. The English site navigation and original message stay unchanged.

## Course evidence
Guide §11.4, §16 and Appendix B: local and hosted technical checks are separate from the genuine 20–50 de-identified inputs and five consented participant sessions. Synthetic cases are explicitly labelled. No invented extraction accuracy, timing comparisons or user comments. Record a 3–5 minute walkthrough, upload it privately/unlisted, invite instructor to the private repo as collaborator and share confirmed evaluator credentials securely.
