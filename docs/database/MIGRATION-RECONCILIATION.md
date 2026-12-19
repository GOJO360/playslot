# Database Migration Reconciliation Report

## Read-Only Audit Summary (Captured 2026-12-19)

**No production migration history rows were mutated or deleted.**

| Environment | Project Ref | Ledger Entries | Schema Status |
| --- | --- | --- | --- |
| **Repository** (`supabase/migrations/`) | Local / Git | 24 files (`20261214000100` → `20261219001200`) | Source of truth |
| **Staging** (`PlaySlot Staging`) | `jlkxqwiqgttindfqwbgq` | 13 entries | All Phase 2 + Instant Booking objects live |
| **Production** (`PlaySlot Demo`) | `zgulnwpmyavwgbojhwfk` | 19 entries | All Phase 2 + Instant Booking objects live |

### Observed Ledger Discrepancy (Cosmetic Only — Zero Schema Drift)

During the PlaySlot 2.1 release to Production, four sequential forward migrations (`000700`, `000900`, `001000`, `001100`) were consolidated cleanly into a single atomic migration (`20261219160552_favorites_partner_and_instant_booking`) so `venues.instant_booking_enabled` and `venues.partner_verified` were created directly with `DEFAULT false` (zero transient window where non-demo venues defaulted `true`).

### Live Production Ledger (`zgulnwpmyavwgbojhwfk`)
1. `20261214000100_account_access`
2. `20261215000100_court_calendar`
3. `20261217000100_booking_approval`
4. `20261217000200_ai_usage`
5. `20261217000300_search_history`
6. `20261217000400_dashboards_and_profiles`
7. `20261217000500_marketplace`
8. `20261218000100_lahore_directory`
9. `20261218000200_owner_requests`
10. `20261218160910_admin_review`
11. `20261218161426_admin_review_hardening_additive`
12. `20261218161929_platform_admin_core`
13. `20261219140607_20261219000200_phase2_hardening`
14. `20261219140635_20261219000300_phase2_security_and_ops`
15. `20261219140726_20261219000400_lock_ai_refunds`
16. `20261219140728_20261219000500_db_aal2_helper`
17. `20261219140757_20261219000600_enforce_aal2_admin_mutations`
18. `20261219160247_20261219000800_notifications_and_manager_stats`
19. `20261219160552_favorites_partner_and_instant_booking`

### Verification for Fresh Databases
A fresh Supabase/PostgreSQL database initialized by running every file in `supabase/migrations/` in filename order arrives at the **exact same final table definitions, triggers, RLS policies, and RPC signatures** as both Staging and Production.

### Required Production Action
**None.** Do not rewrite applied history or insert synthetic rows into `supabase_migrations.schema_migrations`. Continue adding new forward-only migrations for future releases.
