# PlaySlot System, AI & Database Architecture

## 1. High-Level System Architecture

```mermaid
flowchart TB
  Browser["Player / Manager / Admin Browser"] --> Vercel["Vercel Hosting (bom1 Mumbai)\nNext.js 16 App Router + Server Actions"]
  Vercel --> Auth["Supabase Auth\nPKCE + Email Verification + TOTP MFA"]
  Vercel --> PG["PostgreSQL (ap-south-1 Mumbai)\nRLS + SECURITY DEFINER RPCs"]
  Vercel --> AI["POST /api/ai/search\nGoogle Gemini (Primary) / OpenAI (Optional Fallback)"]
  PG --> Vercel
```

- **Production Environment:** `PlaySlot Demo` (`zgulnwpmyavwgbojhwfk`) served at `https://playslot-ten.vercel.app/`
- **Staging Environment:** `PlaySlot Staging` (`jlkxqwiqgttindfqwbgq`) served via Vercel Preview branch deployments (strictly isolated env vars)

---

## 2. AI Workflow Architecture (Deterministic Grounding)

```mermaid
flowchart TD
  Q["User Query\n(English / Urdu / Roman Urdu)"] --> V["Input Validation & CSRF Origin Check\n(4 KB limit, 1,000 chars)"]
  V --> Quota["Atomic DB Quota Check\nconsume_ai_search() (20/day PKT)"]
  Quota --> LLM["Gemini Structured JSON Extraction\n(optional OpenAI fallback)"]
  LLM --> Parse["Server-Side Schema Validation\n(additionalProperties: false)"]
  Parse --> Missing{"Missing fields?"}
  Missing -- Yes --> Clarify["Return HMAC-signed continuation\n& follow-up question"]
  Missing -- No --> Overlap["Deterministic PKT Overlap\n& Budget Calculation"]
  Overlap --> Slots["Live PostgreSQL Slot Lookup\nopenSlots(day)"]
  Slots --> Cards["Result Cards → Arena Booking\n(Never invents prices or availability)"]
```

**Key Principle:** AI extracts *intent only*. All availability, consecutive block validation, PKR pricing, and booking confirmations are computed deterministically by PostgreSQL.

---

## 3. Database Entity-Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : has
  AUTH_USERS ||--o{ VENUE_MEMBERSHIPS : manages
  AUTH_USERS ||--o{ BOOKINGS : places
  AUTH_USERS ||--o{ NOTIFICATIONS : receives
  AUTH_USERS ||--o{ FAVORITE_VENUES : saves
  AUTH_USERS ||--o| PLATFORM_ADMINS : elevated_to
  AUTH_USERS ||--o{ AI_USAGE : tracks
  AUTH_USERS ||--o{ SEARCH_HISTORY : logs

  VENUES ||--o{ COURTS : contains
  VENUES ||--o{ VENUE_MEMBERSHIPS : assigned
  VENUES ||--o{ FAVORITE_VENUES : favorited_in
  COURTS ||--o{ COURT_SLOTS : publishes
  COURTS ||--o{ BOOKINGS : booked_for
  BOOKINGS ||--o{ COURT_SLOTS : reserves
```

---

## 4. Instant Booking Sequence Diagram

```mermaid
sequenceDiagram
  actor Player
  participant App as Next.js Server Action
  participant DB as PostgreSQL (request_booking)

  Player->>App: Confirm booking (slot, duration, quote, key)
  App->>DB: RPC request_booking(p_slot, p_minutes, p_quote, p_key)
  DB->>DB: Lock idempotency key & check exact replay
  DB->>DB: Check same-player overlap (raise overlap_existing)
  DB->>DB: Verify instant_booking_enabled & (is_demo OR partner_verified)
  DB->>DB: lock_booking_slots() FOR UPDATE (ordered)
  DB->>DB: Revalidate clock_timestamp() & server price_pkr
  DB->>DB: INSERT bookings (status='confirmed')
  DB->>DB: UPDATE court_slots SET booking_id = result
  DB->>DB: INSERT player & manager notifications
  DB-->>App: booking_id
  App->>DB: SELECT status FROM bookings WHERE id = booking_id
  App-->>Player: Confirmed Digital Reservation Ticket (#REF)
```

---

## 5. Partnership Verification & MFA Sequence Diagram

```mermaid
sequenceDiagram
  actor Admin as Super Admin
  participant UI as /admin Platform Console
  participant DB as PostgreSQL

  Admin->>UI: Toggle partner_verified + audit reason
  UI->>UI: Verify currentLevel === 'aal2'
  UI->>DB: RPC set_venue_partner_verified(venue, verified, reason)
  DB->>DB: Require is_aal2() AND is_platform_admin()
  DB->>DB: Update partner_verified (auto-disable instant if revoked)
  DB->>DB: INSERT platform_events audit record
  DB-->>UI: OK
```
