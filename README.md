# PlaySlot — Indoor Sports Venues & Instant Team Slot Booking

**Own the night. Book the court.**

PlaySlot is a Lahore-focused indoor sports marketplace and AI-assisted scheduling platform built with **Next.js 16 (App Router + Turbopack)**, **TypeScript**, **Tailwind CSS**, **Supabase (PostgreSQL + Auth + RLS)**, **Google Gemini** (with optional OpenAI fallback), and **Vercel (`bom1` Mumbai)**.

- **Live Public Demo:** https://playslot-ten.vercel.app/
- **Current Version:** `2.1` (`d2925de`)
- **Timezone & Currency:** `Asia/Karachi` (`PKT`) · `PKR`
- **Visual Identity:** Concept G — *After Hours Elite* (`Barlow Condensed` + `Inter`, Obsidian `#090E15`, Midnight `#101B2D`, Graphite `#1C2938`, Volt Lime `#C6F432`, Court Blue `#38BDF8`)

![Next.js 16](https://img.shields.io/badge/Next.js-16.5.1-090E15?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-101B2D?logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%2B%20RLS-16A34A?logo=supabase)
![Vercel](https://img.shields.io/badge/Vercel-bom1%20Mumbai-090E15?logo=vercel)

---

## Problem Statement

Booking indoor sports venues in Lahore (padel, futsal, indoor cricket, badminton, table tennis, squash, basketball) typically requires manual WhatsApp messages and phone calls to verify open hours, compare prices across areas, and coordinate overlapping windows for an entire group.

## Solution

PlaySlot combines:
1. **Verified Venue Discovery:** Separates real informational Lahore directory listings (addresses, sports, Google Maps directions) from simulated bookable demo venues and verified participating partners.
2. **Arena Booking & Atomic Instant Confirmation:** Desktop multi-court timeline + mobile grouped slot picker (30, 60, and 90-minute durations) backed by PostgreSQL transactions that prevent double bookings, overlapping reservations, and price tampering.
3. **Ask PlaySlot AI:** Accepts natural-language requests in **English, Urdu (اردو), and Roman Urdu**, extracts structured constraints via Gemini, and executes deterministic server-side overlap matching against live database availability — never inventing courts, slots, or prices.

---

## Key Features

- **Marketplace & Discovery (`/venues`, `/find`):** Sport, area, date, keyword, max-price, and sorting filters, mobile filter drawer, **`VenueCompareBar`** (up to 3 venues side by side), and **`FavoriteHeart`** saved venues.
- **Instant Booking (`/bookings`, `/bookings/request`):** Atomic confirmation inside `public.request_booking()`, strict same-key idempotency, overlap rejection (`overlap_existing`), server-side PKR pricing, printable reservation tickets (`Print / Save PDF`), and explicit simulated-demo payment notices.
- **Ask PlaySlot AI (`/ask`, `/api/ai/search`):** Multi-player window overlap, budget cap, follow-up continuation tokens, Roman Urdu & Urdu support, privacy-safe search history, and DB-enforced daily quota (`20/day`).
- **Role Dashboards:**
  - **Player (`/account`):** Notification Centre (unread badge, mark read / mark all read), Saved Venues, Upcoming & Pending reservations, Profile & Language settings, TOTP MFA enrollment.
  - **Venue Manager (`/manager`, `/manager/calendar`, `/manager/requests`):** Court & pricing management, manual slot blocking, today/upcoming/estimated monthly revenue KPIs, incoming reservation notifications, cancellation with mandatory reason, and historical pending request resolution.
  - **Super Admin (`/admin`):** Live KPI overview, paginated Users / Bookings / Audit Log views, venue application review (`decide_owner_v2`), manager assignment, **AAL2-protected** partnership verification & Instant Booking activation controls.

---

## Architecture Overview

```mermaid
flowchart LR
  U["Browser (Desktop / Mobile)"] --> N["Next.js 16 App Router (Vercel bom1)"]
  N --> A["Supabase Auth (PKCE + TOTP MFA)"]
  N --> DB["PostgreSQL + RLS + SECURITY DEFINER RPCs"]
  N --> AI["POST /api/ai/search → Gemini API (optional OpenAI fallback)"]
  DB --> N
```

See detailed diagrams in [docs/architecture/SYSTEM-ARCHITECTURE.md](docs/architecture/SYSTEM-ARCHITECTURE.md).

---

## Roles & Permissions

| Role | Scope | Enforcement |
| --- | --- | --- |
| **Visitor (Anon)** | Browse public homepage, venue directory, open slot availability | `anon_exec = false` on all privileged RPCs |
| **Player** | Instant booking, own history, cancellation, favourites, notifications, Ask AI | RLS `auth.uid()` + DB constraints |
| **Venue Manager** | Assigned venues only (`venue_memberships`), courts, slots, cancel with reason | `venue_memberships` check in RPCs |
| **Reviewer** | Venue onboarding applications (`owner_requests`) | `can_review()` + `is_aal2()` |
| **Super Admin** | Platform KPIs, paginated users/bookings/audit logs, partnership & Instant Booking controls | `is_platform_admin()` + `is_aal2()` + last-admin DELETE trigger |

---

## Tech Stack

- **Frontend:** Next.js `16.5.1`, React `19.2.7`, TypeScript `5.9.3`, Tailwind CSS `3.4.19`
- **Backend & Database:** Supabase PostgreSQL, Row-Level Security, `@supabase/ssr`, `@supabase/supabase-js`
- **AI:** Google Gemini (primary), optional OpenAI fallback (`server-only`)
- **Hosting & CI:** Vercel (`bom1` Mumbai), GitHub Actions (free `ubuntu-latest`)

---

## Local Setup

```bash
git clone https://github.com/GOJO360/playslot.git
cd playslot
npm ci
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, AI_API_KEY, AI_MODEL
npm run dev
```

### Environment Variables (`.env.example` — placeholders only)

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase publishable/anon key (never `service_role`) |
| `AI_API_KEY` | Yes (for Ask AI) | Google Gemini API key (server-side only) |
| `AI_MODEL` | Optional | Gemini model identifier |
| `OPENAI_API_KEY` | Optional | Optional backup AI provider key (server-side only) |
| `APP_URL` | Optional | Canonical origin override for auth callbacks |

---

## Verification & Testing

```bash
npm run lint                                    # ESLint (--max-warnings=0)
npm run typecheck                               # TypeScript (--noEmit)
node --test tests/unit/*.test.mjs               # 14/14 unit tests
npm run build                                   # Next.js production build
```

Database integration tests (`tests/integration/*.sql`, `tests/integration/*.test.mjs`) require an isolated PostgreSQL instance (`TEST_DATABASE_URL`). Never run destructive test suites against production.

---

## Documentation Index

- [Architecture & Sequence Diagrams](docs/architecture/SYSTEM-ARCHITECTURE.md)
- [Migration Reconciliation](docs/database/MIGRATION-RECONCILIATION.md)
- [Security Policy & Controls](SECURITY.md)
- [Changelog](CHANGELOG.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Draft Release Notes v2.1.0](docs/deployment/RELEASE-v2.1.0.md)
- [University Capstone & Portfolio Pack](docs/submission/CAPSTONE-AND-PORTFOLIO.md)

---

## Current Limitations

- Demo venues simulate live calendars and clearly label tickets as requiring **no actual payment**.
- No online payment gateway is integrated (zero additional operating cost).
- Free Supabase built-in email mailer is rate-limited; custom SMTP is recommended before public commercial signup volume.
- GitHub Actions currently runs `npm ci`, `lint`, `typecheck`, `14` unit tests, and `next build`; isolated PostgreSQL & Playwright CI jobs remain planned follow-up work.

## Contributors

- **Saad Wasim** (`GOJO360`) — Product owner & project author.
