# PlaySlot v2.1.0 — Draft Release Notes & Branch Cleanup Proposal

- **Release Tag (Draft — do not tag until owner approves):** `v2.1.0`
- **Production Commit:** `d2925de`
- **Live URL:** https://playslot-ten.vercel.app/
- **Deployment Region:** Vercel `bom1` (Mumbai) · Supabase `ap-south-1` (Mumbai)

## Highlights
- **Concept G — After Hours Elite:** Cinematic Obsidian/Volt Lime/`Barlow Condensed` + `Inter` identity with 6 original illustrative sports photographs and reduced-motion-safe animations.
- **Atomic Instant Booking:** Auto-confirms valid demo/partner bookings inside a single PostgreSQL transaction with ordered `FOR UPDATE` row locks, strict idempotency, and overlap rejection (`overlap_existing`).
- **Partnership Verification Gate:** AAL2-enforced Super Admin controls for `partner_verified` and `instant_booking_enabled` (both default `false`). Revoking partnership automatically disables Instant Booking.
- **Marketplace & Player Experience:** `FavoriteHeart`, `SavedVenuesCard`, `VenueCompareBar` (up to 3 venues), in-app `NotificationsCard`, and printable confirmed reservation tickets explicitly stating no actual payment is required for demo reservations.
- **Manager & Admin Operations:** Manager KPI summaries, cancellation with mandatory reason, incoming booking notifications, and paginated Admin Users / Bookings / Audit Logs.

## Known Limitations
- Demo reservations are simulated (no real money collected; online payment gateway intentionally deferred at \$0 extra cost).
- Free Supabase Auth mailer is rate-limited; custom SMTP is recommended before public commercial signup volume.
- Isolated PostgreSQL & Playwright CI jobs are not yet added to `.github/workflows/ci.yml`.

## Proposed Branch Cleanup List (Do NOT delete without owner approval)
All branches below are **100% merged into `main` (`d2925de`)** with **0 unmerged commits**:
- **Remote candidates to prune later (optional):** `origin/part-8/admin-review`, `origin/polish/startup-launch`, `origin/phase2/arena-upgrade`, `origin/feature/instant-booking`
- **Local historical candidates:** `part-4a/venue-calendar`, `part-4b/booking-approval`, `part-5/ai-slot-search`, `part-6a/search-experience`, `part-6b/product-polish`, `part-7/marketplace`, `part-7/release-candidate`, `part-8/admin-review`, `part-8/submission`, `polish/startup-launch`, `phase2/arena-upgrade`, `feature/instant-booking`
- **Keep permanently:** `main` (and `chore/final-professionalisation` until merged).

## Recommended Free GitHub Repository Protections
- Enable **Branch protection / Ruleset on `main`**: require pull requests, block force-pushes, block deletions, require `PlaySlot CI / verify` status check.
- Keep repository visibility unchanged until owner explicitly decides on open-source licensing.
