# Venue review pilot

Local branch (`part-8/admin-review`) only. Do not apply to production or push to the private repository until fresh release authorization is given.

## Database setup (additive migrations)
Apply all migrations in filename order on a disposable local Supabase database, including:
1. `supabase/migrations/20261218000200_owner_requests.sql`
2. `supabase/migrations/20261218000300_admin_review.sql`
3. `supabase/migrations/20261218000400_admin_review_hardening.sql`

With confirmed local fixtures and no pending requests, run `tests/integration/owners.sql` and `tests/integration/admin-review.sql` as operator. Both scripts roll back cleanly.

## Operator provisioning (SQL Editor only)
Never grant or revoke reviewer access from browser clients, client metadata, role fields, or query parameters. Never elevate a demo player or demo manager. Require MFA on every dedicated reviewer account before broad rollout.

In Supabase SQL Editor, replace the placeholder with an independently verified, email-confirmed dedicated account UUID from **Authentication > Users**:

```sql
insert into public.platform_reviewers(user_id) values ('<verified UUID>');
```

Sign in and open **My account → Review venue applications** (`/admin`).

## Manual review workflow
- Only verified, email-confirmed entries in `public.platform_reviewers` can view `/admin` or call `owner_queue_page` / `decide_owner_v2`.
- Queue data is paginated (10 per page, oldest first) and limited to venue details, applicant email/confirmation status, and follow-up verification notes.
- Reviewers manually verify location, original photos, an independently published business phone number (never contacting businesses without explicit approval), authority to manage bookings, and duplicates.
- **Approve**: Atomic transaction locks the pending request and normalized venue name/area, checks optimistic `version` (preventing stale-form decisions), blocks self-review, blocks unconfirmed accounts, blocks existing PlaySlot venues and existing Lahore directory matches (which require a separate claim workflow with independent proof and operator approval), creates the new venue, grants `venue_memberships` scoped only to that new venue, and records an audit entry in `owner_decisions` and `owner_review_events`. Approved owners still need to add courts, PKR prices, and published slots in **My venues**.
- **Request more information**: Transitions the application to `info_requested` with a reviewer note (never asking for CNICs or government ID scans) and lets the applicant submit a follow-up text note on `/list-venue` via `respond_owner_request`.
- **Decline**: Requires a written reason (`3–500` chars) and explicit confirmation checkbox, records the decision in `owner_decisions` and `owner_review_events`, and never grants membership.

## Revocation & rollback
Revoke reviewer access immediately in SQL Editor:

```sql
delete from public.platform_reviewers where user_id = '<verified UUID>';
```

Revocation takes effect immediately on the next page load, server action, or RPC call — even for an already signed-in browser session. Previously approved venue memberships require separate operator review.

To roll back the app without losing audit history, keep the frozen submission release (`6e8f963bfaf6`) available and do not drop `owner_decisions` or `owner_review_events`.
