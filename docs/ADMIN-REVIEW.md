# Platform administration & venue review

Local branch (`part-8/admin-review`) only. Do not apply to production or push to the private repository until fresh release authorization is given.

## Privilege boundaries
- **Player**: browses venues, requests/cancels personal bookings, applies on `/list-venue`. Denied `/admin`.
- **Venue manager**: manages courts, schedules, and booking approvals for assigned venues in `venue_memberships`. Denied `/admin`.
- **Platform reviewer (`public.platform_reviewers`)**: opens `/admin` to read the paginated venue application queue and approve, request more info, or decline applications. Cannot view user lists or run platform administration actions.
- **Platform Super Admin (`public.platform_admins`)**: opens `/admin` with full platform administration (manage reviewer access, edit bookable venue names/areas, assign/remove venue managers, view recent audit events) **plus** venue application review. Super Admin membership itself can **only** be granted or revoked via Supabase SQL Editor—never from browser clients or self-registration.

## Database setup (additive migrations)
Apply migrations in filename order on a disposable local Supabase database (or hosted Supabase after release authorization):
1. `supabase/migrations/20261218000200_owner_requests.sql`
2. `supabase/migrations/20261218000300_admin_review.sql`
3. `supabase/migrations/20261218000400_admin_review_hardening.sql`
4. `supabase/migrations/20261218000500_platform_admin.sql`

With confirmed local fixtures, run `tests/integration/owners.sql`, `tests/integration/admin-review.sql`, and `tests/integration/platform-admin.sql` as operator. All three roll back cleanly.

## Operator provisioning (SQL Editor only)
Never hardcode emails in code or migrations, never trust client metadata or role strings, and never elevate demo player or demo manager accounts. Require multi-factor authentication (MFA) on every admin and reviewer account before broad rollout.

1. Look up the dedicated, email-confirmed account in **Supabase → Authentication → Users** (for example, your personal account after confirming its email) and copy its verified User UID.
2. **Grant Full Platform Super Admin** (includes venue review + user/venue management):
   ```sql
   insert into public.platform_admins(user_id) values ('<verified UUID>');
   ```
3. **Or grant Venue Reviewer only** (venue application review without user/venue administration):
   ```sql
   insert into public.platform_reviewers(user_id) values ('<verified UUID>');
   ```
4. Sign in and open **My account → Platform administration** (or **Review venue applications**) at `/admin`.

## Audit & safety guarantees
- Every `/admin` request passes through `src/proxy.ts` (`Cache-Control: private, no-store`) and re-verifies the Supabase session + database privilege in both server components and server actions.
- Venue approvals lock the application (`FOR UPDATE`) and normalized venue name/area (advisory locks), check optimistic `version` (`40001` on stale forms), block self-review, block unconfirmed accounts, block existing PlaySlot venues and existing Lahore directory matches, scope `venue_memberships` strictly to the newly created venue, and log to `owner_decisions` + `owner_review_events`.
- Platform Super Admin actions (`platform_change`) lock `platform_admins` (`FOR SHARE`), require an audited reason (`3–500` chars) and explicit confirmation checkbox, block modifying self or other Super Admins, block assigning unconfirmed accounts, and log every action to `platform_events`.

## Revocation & rollback
Revoke privileges immediately in Supabase SQL Editor:

```sql
delete from public.platform_admins where user_id = '<verified UUID>';
delete from public.platform_reviewers where user_id = '<verified UUID>';
```

Revocation takes effect immediately on the next request—even for an active logged-in session. Keep the frozen release (`6e8f963bfaf6`) deployable on Vercel for rollback, and do not drop `owner_decisions`, `owner_review_events`, or `platform_events`.
