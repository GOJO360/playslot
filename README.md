# PlaySlot

**[Live app](https://playslot-ten.vercel.app/)** | [Private GitHub](https://github.com/GOJO360/playslot) | [Release and operator notes](docs/RELEASE.md)

Browse venues is the main public flow. Compare indoor courts by sport, area, Karachi date and price per half hour. Open a venue, pick a duration and sign in to review the total. The venue manager must approve a submitted request. Ask PlaySlot and the manual time list remain available.

## Owners and team search

[Apply to list your venue](https://playslot-ten.vercel.app/list-venue). Apply the owner_requests migration after the directory. Operators verify ownership before assigning a new venue. Ask supports English, Urdu and Roman Urdu with automatic detection and manual reply translation. See [operator steps](docs/RELEASE.md).

## Local setup

Use Node.js 24, npm, Docker Desktop and the [Supabase CLI](https://supabase.com/docs/guides/local-development) v3.6.0. Run these commands from the project root.

```sh
npm ci
supabase start
supabase status
```

A fresh local stack applies [accounts and access](supabase/migrations/20261214000100_account_access.sql) then [courts and calendar](supabase/migrations/20261215000100_court_calendar.sql), [booking approval](supabase/migrations/20261217000100_booking_approval.sql), [AI usage](supabase/migrations/20261217000200_ai_usage.sql), [search history](supabase/migrations/20261217000300_search_history.sql) and [dashboards and profiles](supabase/migrations/20261217000400_dashboards_and_profiles.sql), followed by [marketplace listings and backup model support](supabase/migrations/20261217000500_marketplace.sql). On an existing Part 3B through Part 7 stack, run `supabase migration up` from this folder with CLI v3.6.0 (local by default). This preserves accounts, memberships, courts and slots. Run `npm ci` for the updated lockfile. Restart the local stack after changing Auth configuration or templates. Avoid resetting an existing database.

1. Copy `.env.example` to `.env.local` if the latter is missing. Keep real values out of Git.
2. Set `NEXT_PUBLIC_SUPABASE_URL` to the local API root (normally `http://127.0.0.1:54321`) and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the local publishable key from `supabase status`. Keep admin keys out of the app. For Ask PlaySlot, set the server values described below.
3. Run `npm run dev` and open [PlaySlot](http://localhost:3000). Restart Next.js after changing environment values. The homepage works without credentials.

## Test registration and manager assignment

1. Register [a player](http://localhost:3000/register) as `player@example.test` with a unique test password of at least eight characters. In [local Mailpit](http://127.0.0.1:54324), open the confirmation email. Enter the same email and six-digit code at [Confirm email](http://localhost:3000/auth/confirm) within an hour. The [email template](supabase/templates/confirmation.html) sends a code. With confirmations disabled, registration opens the account directly.
2. Sign out. Repeat registration for `manager@example.test` with a different password. Both accounts start as players. Sign out again.
3. **Operator only** — open the local Studio URL from `supabase status`. In SQL Editor, run [assign-manager.sql](supabase/dev/assign-manager.sql) against the development database. It requires the confirmed manager email, creates two demo venues and assigns only Demo Padel Club. It is safe to repeat for these fixtures.

Protected pages verify the Supabase user on the server. The proxy refreshes the HttpOnly session cookies. Row-level policies restrict reads to the caller's profile, memberships and assigned venues. Only an operator can change assignments. Removing a membership takes effect on the next request.

## Local marketplace demo

1. After registering the two demo accounts and assigning the test manager, run [the AI fixture](supabase/dev/seed-ai-demo.sql) and then [the marketplace seed](supabase/dev/seed-marketplace.sql) in the local SQL editor. These scripts add synthetic data only. The second script assigns the five demo clubs to the confirmed test manager. Keep both scripts out of production.
2. Open **Browse venues**. The default is tomorrow in Karachi. Choose Badminton to compare Gulberg and Johar Town. Filter to Johar Town and select Demo Shuttle Club. Court 1 costs PKR 600 per half hour. A one-hour request costs PKR 1,200. Pick any open one-hour interval and check the review page.
3. Use separate browser sessions for the player and manager. For an approval test, send the synthetic request, then use **My venues → Demo Shuttle Club → Requests**. Refresh Browse after approval or cancellation to see the change. In a timed user study, stop at review.
4. Rerun the two seed files to refresh the demo dates. Publishing preserves manual blocks and confirmed allocations. The public catalogue uses a separate listing reference. It shows only courts with future open inventory, and only the selected day's bookable starts. Court, venue, booking and membership tables remain private.

## Dashboards and settings

- **My account** shows the next three future bookings in each active status and the full counts from the booking history function. Use **My bookings** for the full timeline and cancellations. Reload after another user makes a decision.
- **Profile settings** accepts an optional display name of up to 50 characters. Blank clears it. English is the default example order. Choosing Roman Urdu puts that example first on Ask PlaySlot. Both languages remain available. The profile owner can update only these two fields.
- **My venues** shows all pending requests across dates and today's published half-hours across all courts per assigned venue. The calendar day starts at Karachi midnight. The totals include elapsed blocks just like the manager calendar. A confirmed hour counts as two reserved blocks.
- On a long page, scroll past the main Find action to see the compact shortcut. On Find it brings the current date picker back into view. Section reveals move 7 px once per page visit. Reduced motion disables the reveals and transitions.

To verify, use the two local accounts in separate browser sessions. Submit a future request, approve it as the manager and cancel it as the player. Reopen both dashboards after each step and compare with Requests and Calendar. Check the profile form with Tab, the arrow keys and Enter. Reload, then check the first example on Ask PlaySlot.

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

## Ask PlaySlot

On a local Part 5 stack, run `supabase migration up` from the project root and rerun the updated demo seed below. The [usage migration](supabase/migrations/20261217000200_ai_usage.sql) adds a private daily counter and an authenticated RPC. Each account gets 20 model-assisted searches per Karachi day. A fallback shares the original quota unit. Failed searches count. Supported short replies, reruns and area changes use no provider quota.

Set `AI_API_KEY` for Gemini in the ignored `.env.local` and restart Next.js. The default primary is `gemini-3.5-flash-lite`. The optional server-only `OPENAI_API_KEY` enables one `gpt-5.4-nano` fallback on connection failures, timeouts, or HTTP 408, 429, 500, 502, 503 and 504. Both providers share the extraction schema and a 12-second deadline. With backup enabled the primary gets up to seven seconds. Invalid output and permanent errors fail closed. Keep both keys out of public variables. Disclose both providers to participants if fallback is enabled.

Try “Any padel in Gulberg at 7 PM tomorrow?” A precise start alone searches one 30-minute block. A team range needs a duration, so ask without one and answer “aik ghanta”. **Why this fits** shows the validated time window and total from live contiguous blocks. Search history stores the answering model and prompt version, including through a direct follow-up or rerun. API tests mock both providers and cover a primary 503, primary timeout, a shared timeout, invalid backup data, quota and model attribution.

Open **Find → Ask PlaySlot** and sign in. Search sends the message to Gemini for field extraction. Omit personal details. The server accepts one JSON `query` of up to 1,000 characters in a 4,096-byte body at `POST /api/ai/search`. It stops waiting for providers after 12 seconds. When asked for a detail, enter just that answer. The server signs the partial criteria for your account for 15 minutes, validates them again and replaces only the requested field. **Edit request** lets you revise the text and **Start again** clears the form.

Search covers one Karachi date at a time. For future availability, `kal` means tomorrow and a weekday means its next occurrence including today. Give a single time range per person, ending by midnight. Sport and area match exactly after normalizing case and spacing. The optional budget covers all blocks together. The server computes the intersection and filters the public `booking_options` rows for the full duration. **Review request** rechecks availability. Only **Send request** creates a pending booking for venue approval.

### Recent searches and area changes

- The app records completed searches in `search_history`. Row-level policies restrict reads and inserts to the signed-in owner. The saved fields cover sport, area, previous area if changed, absolute Karachi date, shared start and end, duration, total budget, outcome, count, model and prompt version. PlaySlot excludes the raw conversation, teammate names, individual windows and result cards.
- **Recent searches** shows up to five distinct searches from the last 50 entries, newest first. **Reopen** uses the saved calendar date and reads current prices, blocks and reservations. Past dates offer **Edit date**. Rechecks save a fresh outcome.
- Only after zero exact results does the server offer areas from published open slots that meet every other constraint. Select one with **Try [area]**. The server rechecks the original search and the new area before switching. If availability changed, reopen the original search.
- The same endpoint accepts `{ query, continuation }` for a follow-up, `{ searchId }` for a recheck and `{ searchId, area }` for an area change. The server loads the saved criteria under the current session and rejects extra fields.

### Synthetic demo and live smoke check

Run [seed-ai-demo.sql](supabase/dev/seed-ai-demo.sql) in the local SQL Editor on the day of the demo. It publishes six half-hours for tomorrow in Asia/Karachi from 18:00 to 21:00 at Demo Padel Club (synthetic), Gulberg, Court A, Padel, PKR 1,500 per block. It also publishes Court B at Demo Racquet Club (synthetic) in DHA from 19:00 to 20:00 at the same price. Repeating the seed preserves blocks and bookings. Use an open fixture for these checks.

- **English** — Padel in Gulberg tomorrow for 60 minutes. Ali is free 6–8 pm and Sara 7–9 pm. Max PKR 3,000 total.
- **Roman Urdu** — Kal Gulberg mein padel 60 minute ke liye. Ali shaam 6 se 8 aur Sara shaam 7 se 9 free hain. Kul budget 3000 rupay.

Both should return the synthetic court from 19:00 to 20:00 PKT tomorrow for PKR 3,000. Open the card and check date, court, time and total on the review page. To test the real model, use a normal server with an authorized key and try both messages. A successful mocked run only verifies the app given the fixture extractions.

To try a follow-up, remove “for 60 minutes” or “60 minute ke liye” from the example. Answer the duration question with “60 minutes” or “aik ghanta”. For a no-match demo, use an area with no published matches and choose **Try DHA**. Check that the card still shows 19:00–20:00 and PKR 3,000. Reopen it after approval to check that the reserved time disappears.

### Local search tests

Use a disposable local database, both demo accounts, their test passwords and the local operator connection described below, the seed above, a production build and a free port 3002. Run from the project root with Node 24. The API suite starts a loopback Next.js server with test-only Gemini and OpenAI fetch mocks, uses real local Auth and PostgREST, temporarily changes the synthetic price and blocks, and approves and cancels a test request. It removes its history rows, booking and temporary assignment and restores the player’s usage. Keep both accounts and courts idle during this suite.

```sh
npm run build
node --env-file=.env.local --test tests/unit/ai-date.test.mjs tests/integration/ai-usage.test.mjs tests/integration/ai-search.test.mjs
```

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

## Submission release: Lahore directory and authentication

Apply [the directory migration](supabase/migrations/20261218000100_lahore_directory.sql) after the marketplace migration. The 21 real directory listings are informational only; the existing five demo venues have simulated pricing and time slots. 16 directory entries have coordinates; the other five provide address-based directions. Ask PlaySlot location permission is optional and browser-only. Read [operator and security notes](docs/RELEASE.md) for hosted auth, SMTP, evaluator access and evidence limits.

Run `node --test tests/unit/*.test.mjs` for fixed-clock and location tests. Apply `tests/integration/directory.sql` against the local database for public read and write-denial checks. Configure APP_URL for the actual site origin.

## Credits and AI assistance

PlaySlot is a semester AI project. Saad Wasim directed the project scope, reviewed milestones and approved deployment; ChatGPT/Codex assisted architecture, implementation, testing, directory research, generated representative imagery and documentation. Gemini powers runtime extraction; optionally OpenAI backs it up. The venue directory sources are linked in the migration . See the course AI declaration and evaluation materials. No real-user study results are claimed without consented evidence.
