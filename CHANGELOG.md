# Changelog

All notable changes to PlaySlot are documented here, verified against Git history.

## [2.1.0] — 2026-12-19 (`d2925de`)
### Added
- **Atomic Instant Booking (`20261219000700`–`20261219001200`):** Valid bookings auto-confirm (`status = 'confirmed'`) and reserve all consecutive 30-minute `court_slots` atomically while leaving historical `pending` rows untouched.
- **Partnership Verification Gate:** Added `partner_verified` and `instant_booking_enabled` (default `false`) on `public.venues`. Non-demo venues cannot activate Instant Booking unless `partner_verified = true`, even for AAL2 Super Admins. Revoking partnership automatically disables Instant Booking.
- **Strict Idempotency & Overlap Protection:** `request_booking()` returns existing records only for exact `submission_key` replays and rejects conflicting overlaps with `overlap_existing`.
- **In-App Notifications:** RLS-scoped `public.notifications` table, player & manager `<NotificationsCard />` with unread count, mark read, and mark all read.
- **Favourites & Comparison:** RLS-scoped `public.favorite_venues`, `<FavoriteHeart />` on `/venues` cards, `<SavedVenuesCard />` on `/account`, and `<VenueCompareBar />` (up to 3 venues).
- **Digital Reservation Tickets:** Animated `ticket-pop` confirmed tickets with `#REF`, PKT interval, total PKR, `Print / Save PDF`, and explicit simulated-demo payment notice.
- **Manager Operational KPIs:** `manager_venue_summary()` showing today's confirmed bookings, upcoming bookings, and estimated monthly revenue.

## [2.0.0] — 2026-12-19 (`6e25913`)
### Added
- **Concept G — After Hours Elite Visual Identity:** `Barlow Condensed` + `Inter` typography, Obsidian/Midnight/Graphite/Volt Lime/Court Blue WCAG 2.2 AA palette, 6 original illustrative editorial sports photographs in `public/arena/`, and reduced-motion-safe CSS motion system.
- **Security Hardening (`20261219000200`–`20261219000600`):**
  - Advisory-locked `trg_protect_last_platform_admin` trigger preventing concurrent removal of the final Super Admin.
  - Database-level `public.is_aal2()` check enforced inside `platform_change()` and `decide_owner_v2()`.
  - `refund_ai_search_for_user()` restricted exclusively to `service_role`.
  - Origin host CSRF check on `POST /api/ai/search` and unused AI origins removed from CSP `connect-src`.
- **Super Admin Paginated Views:** Real KPI strip + paginated Users, Cross-Venue Bookings, and Audit Log sections in `/admin`.
- **Manager Cancellation:** `cancel_booking_as_manager()` with mandatory recorded reason and atomic slot release.
- **CI Workflow:** Free-tier `.github/workflows/ci.yml` running lint, typecheck, unit tests, and production build.

## [1.0.0] — 2026-12-19 (`0a4fead` / `ce9830e`)
### Added
- Core Lahore indoor sports marketplace, 21 real directory listings + 5 simulated demo venues.
- Supabase Auth (email verification, recovery, TOTP MFA enrollment UI).
- Arena Booking desktop multi-court timeline + mobile grouped slot picker (30/60/90 min).
- Atomic duplicate pending booking guard (`20261219000100_dedupe_pending_bookings.sql`).
- Ask PlaySlot AI (English, Urdu, Roman Urdu, team overlap matching, 20/day DB rate limit).
- Vercel `bom1` Mumbai alignment, `robots.txt`, `sitemap.xml`, `X-Robots-Tag: noindex` on private routes, and WCAG AA 100/100 Desktop Accessibility.
