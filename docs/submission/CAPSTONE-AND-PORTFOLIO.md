# PlaySlot — University Capstone & Portfolio Pack

> Note: No official university formatting rubric was provided in the repository; this document follows standard Software Engineering / AI capstone structure without fabricating external survey findings or academic evaluation scores.

## 1. Project Abstract
PlaySlot is an indoor sports venue discovery and AI-assisted team scheduling marketplace designed for Lahore, Pakistan (`Asia/Karachi`, `PKR`). Players can discover venues, compare up to three options side by side, coordinate overlapping free windows across teammates using natural-language **English, Urdu, or Roman Urdu** queries powered by Google Gemini, and confirm reservations atomically via **Instant Booking** backed by PostgreSQL Row-Level Security and transactional slot locking.

## 2. Problem Statement & Objectives
- **Problem:** Coordinating indoor sports sessions in Lahore relies on fragmented WhatsApp chats and phone calls to check open slots, compare PKR pricing, and match every player's availability.
- **Objectives:**
  1. Unify public Lahore venue discovery (21 informational listings) with simulated bookable demo calendars (5 venues).
  2. Build a grounded AI assistant that extracts constraints in English/Urdu/Roman Urdu without hallucinating slots or prices.
  3. Eliminate double bookings, price tampering, and unauthorized admin mutations using database-level enforcement.

## 3. Core AI Methodology (Honest Separation of Concerns)
- **Probabilistic layer (Gemini / optional OpenAI fallback):** Extracts structured JSON (`sport`, `area`, `date`, `windows[]`, `durationMinutes`, `maxTotalPkr`, `ambiguous`) under strict JSON Schema (`additionalProperties: false`).
- **Deterministic layer (TypeScript + PostgreSQL):** Computes exact multi-player time-window intersection in `Asia/Karachi`, checks live `court_slots`, verifies venue eligibility (`instant_booking_enabled` AND `is_demo OR partner_verified`), and computes total PKR cost.

## 4. 5-Minute Presentation Outline & Demo Script
1. **0:00–0:45 — Problem & Concept G Hero:** Show `https://playslot-ten.vercel.app/` (*"Own the night. Book the court."*).
2. **0:45–1:45 — Discovery & Comparison:** Open `/venues`, filter by sport/area, show `Demo · Instant Booking` vs real Lahore directory listings, add venues to `VenueCompareBar`, toggle `FavoriteHeart`.
3. **1:45–3:00 — Ask PlaySlot AI (English + Roman Urdu):** Demonstrate team overlap query (*"Kal Gulberg mein padel 60 minute ke liye..."*), show deterministic breakdown + booking link.
4. **3:00–4:00 — Atomic Instant Booking & Ticket:** Select 60-min slot, confirm, display animated digital reservation ticket with `#REF`, `Print / Save PDF`, and simulated-payment notice.
5. **4:00–5:00 — Security & Dashboards:** Highlight Notification Centre, Manager KPIs + cancel-with-reason, and Super Admin AAL2 MFA + partnership verification controls.

## 5. Viva Preparation (Key Q&A)
- **Q: How do you prevent double bookings under simultaneous clicks?**
  - **A:** `request_booking()` runs inside a single PostgreSQL transaction using `lock_booking_slots()` (`SELECT ... FOR UPDATE ORDER BY starts_at`), advisory locks per idempotency key and `(player_id, court_id)`, and checks `allocated = p_minutes / 30`.
- **Q: How do you guarantee the AI never invents fake prices or slots?**
  - **A:** The LLM only extracts search constraints as strict JSON. Actual prices, venues, and open times come exclusively from live PostgreSQL queries.
- **Q: What happens if a Super Admin's password leaks?**
  - **A:** Privileged mutation RPCs (`platform_change`, `decide_owner_v2`, `set_venue_instant_booking`, `set_venue_partner_verified`) enforce `public.is_aal2()` inside PostgreSQL itself — blocking AAL1 JWTs even if someone bypasses the Next.js UI.

## 6. Portfolio / CV / LinkedIn Copy
- **CV Bullet:** *Built **PlaySlot 2.1**, a full-stack indoor sports marketplace & AI team-scheduling app (Next.js 16, TypeScript, Supabase PostgreSQL/RLS, Gemini, Vercel `bom1`) featuring atomic Instant Booking, trilingual NL search (English/Urdu/Roman Urdu), AAL2 MFA enforcement at the DB layer, and 258ms median warm availability latency at \$0 extra cost.*
- **Portfolio Summary:** End-to-end production web app solving group indoor sports scheduling in Lahore with deterministic AI grounding, transactional PostgreSQL anti-double-booking guarantees, and a bespoke dark-first athletic design system (*After Hours Elite*).
