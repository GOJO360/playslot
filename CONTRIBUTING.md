# Contributing to PlaySlot

## Development Workflow
1. Create a feature branch from `main` (e.g., `feature/short-name` or `chore/short-name`). Never commit directly to `main` or force-push.
2. Keep changes minimal, typed, and aligned with **Concept G — After Hours Elite** (`Barlow Condensed` + `Inter`, WCAG 2.2 AA contrast, reduced-motion support).
3. **Never** run destructive tests against production (`PlaySlot Demo`). Use `PlaySlot Staging` or an isolated local PostgreSQL instance.
4. **Never** commit `.env`, `.env.local`, API keys, tokens, or `service_role` credentials.

## Database Migrations
- Add new forward migrations under `supabase/migrations/` using timestamp prefix `YYYYMMDDHHMMSS_description.sql`.
- Never rewrite previously applied migration files.
- Always pair `SECURITY DEFINER` RPCs with explicit `revoke all ... from public, anon, authenticated;` before minimal `grant execute`.
- Enforce `public.is_aal2()` on privileged Super Admin mutation RPCs.

## Required Checks Before PR
```bash
npm run lint
npm run typecheck
node --test tests/unit/*.test.mjs
npm run build
```

## Cost Discipline
PlaySlot operates at **\$0 additional operating cost**. Do not introduce paid SaaS services, paid map APIs, or external SMS/push gateways without explicit owner approval.
