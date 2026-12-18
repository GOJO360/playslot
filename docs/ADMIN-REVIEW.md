# Venue review pilot

Local branch only. Apply migrations in filename order to disposable Supabase. With confirmed local fixtures and no pending requests, run tests/integration/admin-review.sql as operator. It rolls back. Test /admin as visitor, player and manager before assigning a separate confirmed operator. Require MFA before production use.

In Supabase SQL Editor, replace the placeholder with your independently verified dedicated account UUID from Authentication > Users. Never grant demo or shared accounts reviewer access.

    insert into public.platform_reviewers(user_id) values ('<verified UUID>');

Sign in again and open My Account > Review venue applications. Verify photos privately, call a business number obtained independently, confirm the applicant's email and authority, and check duplicates. These are manual attestations. No uploaded documents or automatic identity verification. Do not approve disputed claims. Check owner_decisions for the audit record.

Revoke immediately with the following operator statement.

    delete from public.platform_reviewers where user_id = '<verified UUID>';

Revocation stops future reads and decisions. Previously assigned management rights require separate review. Keep the frozen app available for rollback. Do not drop tables containing decisions.
