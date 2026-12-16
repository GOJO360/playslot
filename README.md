# PlaySlot

Part 4B adds booking requests, venue approval and cancellations. Use **Open slots** on the homepage to browse or **Account** to sign in. The homepage example still uses sample data.

## Local setup

Use Node.js 24, npm, Docker Desktop and the [Supabase CLI](https://supabase.com/docs/guides/local-development) v3.6.0. Run these commands from the project root.

```sh
npm ci
supabase start
supabase status
```

A fresh local stack applies [accounts and access](supabase/migrations/20261214000100_account_access.sql) then [courts and calendar](supabase/migrations/20261215000100_court_calendar.sql) and [booking approval](supabase/migrations/20261217000100_booking_approval.sql). On an existing Part 3B or 4A stack, run `supabase migration up` from this folder with CLI v3.6.0 (local by default). This preserves accounts, memberships, courts and slots. Run `npm ci` for the updated lockfile. Restart the local stack after changing Auth configuration or templates. Avoid resetting an existing database.

1. Copy `.env.example` to `.env.local` if the latter is missing. Keep real values out of Git.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to the local API root (normally `http://127.0.0.1:54321`) and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the local publishable key from `supabase status`. Keep admin keys out of the app. Leave AI settings blank.
3. Run `npm run dev` and open [PlaySlot](http://localhost:3000). Restart Next.js after changing environment values. The homepage works without credentials.

## Test registration and manager assignment

1. Register [a player](http://localhost:3000/register) as `player@example.test` with a unique test password of at least eight characters. In [local Mailpit](http://127.0.0.1:54324), open the confirmation email. Enter the same email and six-digit code at [Confirm email](http://localhost:3000/auth/confirm) within an hour. The [email template](supabase/templates/confirmation.html) sends a code. With confirmations disabled, registration opens the account directly.
2. Sign out. Repeat registration for `manager@example.test` with a different password. Both accounts start as players. Sign out again.
3. **Operator only** — open the local Studio URL from `supabase status`. In SQL Editor, run [assign-manager.sql](supabase/dev/assign-manager.sql) against the development database. It requires the confirmed manager email, creates two demo venues and assigns only Demo Padel Club. It is safe to repeat for these fixtures.

Protected pages verify the Supabase user on the server. The proxy refreshes the HttpOnly session cookies. Row-level policies restrict reads to the caller's profile, memberships and assigned venues. Only an operator can change assignments. Removing a membership takes effect on the next request.

## Publish and browse slots

1. Sign in as the assigned manager. Open **View my venues**, then **Open calendar** for Demo Padel Club. Create a court and enter its sport and price in whole PKR per 30 minutes. Select **Edit court** to change these details. Open slots display the current price.
2. Choose a future date in the day strip or use the date field and **View**. Select 18:00 through 20:00 and **Publish slots**. This creates four consecutive blocks. The end is exclusive. To cross midnight, publish through 24:00 and continue on the next date.
3. Open [Find an open slot](http://localhost:3000/find) in a second browser as a player or signed-out visitor. Choose the same date. Block 18:00 in the manager window and refresh the player view. Three slots should remain. Publish the same range again and check that 18:00 stays blocked. **Reopen** it to restore all four.
4. Check [My venues](http://localhost:3000/manager) as an ordinary player. The account page should show an access notice. The manager should see no calendar for Demo Sports Hall.

All times use `Asia/Karachi`. PostgreSQL converts local boundaries to UTC instants in `timestamptz` and derives the local calendar date. A slot row means published. The unique court/start key and insert-on-conflict rule keep existing blocks intact, including overlapping or simultaneous submissions. Only assigned managers can read or change the underlying calendar.

The public page and `GET /api/availability?date=YYYY-MM-DD` share an anonymous read. The database returns only upcoming, unblocked, unreserved slots for that Karachi day, with the venue name, area, court name, sport, price and time range. Omitting the date defaults to today. Private venue tables and memberships keep the Part 3B policies.

## Request and approve a booking

1. Publish a future 18:00 to 20:00 range. In a separate browser, open [Find](http://localhost:3000/find) and choose the same day. The duration buttons show total prices. A 90-minute request at PKR 1,500 per block costs PKR 4,500. At 19:30 only 30 minutes fit. Blocks can cross midnight when the next day is also published.
2. Select a duration. Sign in if prompted, review the interval and total, then choose **Send request**. Check [My bookings](http://localhost:3000/bookings) under **Account**. The pending time stays public. Another player can submit an overlapping request.
3. As the assigned manager, open **My venues → Requests**. Approve one request. Refresh the calendar and public list. All approved blocks should show **Reserved** in the calendar and disappear from public results. An overlapping approval now reports a conflict. Decline it or leave it pending. A changed total also prevents approval.
4. As the owner, expand **Cancel booking** and confirm before the start. Only this booking's time reopens. **Cancel request** withdraws a pending request. Pending requests become expired at their start. Confirmed history shows completed after the end. All times use Karachi local time.

A review form has a unique submission key per player. Retries with the same data return the original booking. A new review starts a new request. The database derives the actor from the session. Approval locks the booking, court price, membership and chronologically ordered slot rows. The allocation lives on the slot row alongside a constraint excluding manual blocks. Cancellation releases rows by booking ID. The application never needs an operator key.

## Verification

- Signed out, open both [Account](http://localhost:3000/account) and [My venues](http://localhost:3000/manager). Each should lead to sign-in.
- Sign in as the player, reload Account and open My venues. Expect a return to Account with an access notice. Sign out and verify Account requires sign-in again.
- Start at My venues and sign in as the manager. Reload and check that Demo Padel Club is visible and Demo Sports Hall is absent.
- For the local API tests, set `PLAYER_PASSWORD` and `MANAGER_PASSWORD` in `.env.local` to the two test passwords. Run the tests after the operator step. They use public client permissions against loopback only.

```sh
node --env-file=.env.local --test tests/access.test.mjs
```

After assigning the test manager, run [the calendar SQL tests](tests/integration/calendar.sql) as one script in the local Studio SQL Editor. The script switches to the manager, player and anonymous database roles and rolls its temporary data back. It checks Karachi midnight, price edits, duplicate and overlapping ranges, manual blocks, reopening, private reads and forbidden writes at a second venue. A failed assertion raises a SQL error.

For [booking integration tests](tests/integration/bookings.test.mjs), set `TEST_DATABASE_URL` in your ignored `.env.local` to the local PostgreSQL operator URL from `supabase status`. Use only a disposable local development database with the two demo users above. The suite uses the `pg` development dependency and separate PostgreSQL connections. It creates temporary venues, runs requests under authenticated and anonymous roles and removes its test rows afterward.

```sh
node --env-file=.env.local --test tests/integration/bookings.test.mjs
```

The race tests verify that PostgreSQL actually blocked the second connection before committing the first. They cover duplicate submissions, overlapping approvals and both orders of a manual block competing with approval. Other tests cover gaps, midnight, changed prices, expiry, release, revoked assignments and direct write restrictions.

Stop the Next.js development server before the production build. Keep local Supabase running during authentication checks.

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

At 360 px and desktop width, follow **How it works** and open **See an example**. Escape or the close button should dismiss the dialog.
