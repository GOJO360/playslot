# PlaySlot

Part 3B adds email and password sign-in to the PlaySlot homepage. Open **Account** to get started. The homepage example still uses sample data.

## Local setup

Use Node.js 24, npm, Docker Desktop and the [Supabase CLI](https://supabase.com/docs/guides/local-development) v3.6.0. Run these commands from the project root.

```sh
npm ci
supabase start
supabase status
```

A fresh local stack applies [the migration](supabase/migrations/20261214000100_account_access.sql). For an existing local development stack, run `supabase migration up` to apply pending migrations. With this CLI version, the default target is local. Restart the local stack after changing Auth configuration or templates. Avoid resetting an existing database.

1. Copy `.env.example` to `.env.local` if the latter is missing. Keep real values out of Git.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to the local API root (normally `http://127.0.0.1:54321`) and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the local publishable key from `supabase status`. Keep admin keys out of the app. Leave AI settings blank.
3. Run `npm run dev` and open [PlaySlot](http://localhost:3000). Restart Next.js after changing environment values. The homepage works without credentials.

## Test registration and manager assignment

1. Register [a player](http://localhost:3000/register) as `player@example.test` with a unique test password of at least eight characters. In [local Mailpit](http://127.0.0.1:54324), open the confirmation email. Enter the same email and six-digit code at [Confirm email](http://localhost:3000/auth/confirm) within an hour. The [email template](supabase/templates/confirmation.html) sends a code. With confirmations disabled, registration opens the account directly.
2. Sign out. Repeat registration for `manager@example.test` with a different password. Both accounts start as players. Sign out again.
3. **Operator only** — open the local Studio URL from `supabase status`. In SQL Editor, run [assign-manager.sql](supabase/dev/assign-manager.sql) against the development database. It requires the confirmed manager email, creates two demo venues and assigns only Demo Padel Club. It is safe to repeat for these fixtures.

Protected pages verify the Supabase user on the server. The proxy refreshes the HttpOnly session cookies. Row-level policies restrict reads to the caller's profile, memberships and assigned venues. Only an operator can change assignments. Removing a membership takes effect on the next request.

## Verification

- Signed out, open both [Account](http://localhost:3000/account) and [My venues](http://localhost:3000/manager). Each should lead to sign-in.
- Sign in as the player, reload Account and open My venues. Expect a return to Account with an access notice. Sign out and verify Account requires sign-in again.
- Start at My venues and sign in as the manager. Reload and check that Demo Padel Club is visible and Demo Sports Hall is absent.
- For the local API tests, set `PLAYER_PASSWORD` and `MANAGER_PASSWORD` in `.env.local` to the two test passwords. Run the tests after the operator step. They use public client permissions against loopback only.

```sh
node --env-file=.env.local --test tests/access.test.mjs
```

Stop the Next.js development server before the production build. Keep local Supabase running during authentication checks.

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

At 360 px and desktop width, follow **How it works** and open **See an example**. Escape or the close button should dismiss the dialog.
