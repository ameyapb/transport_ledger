# Phase 2 Sub-plan 1: DB — `profiles` + role-aware RLS — Design

**Date:** 2026-08-12
**Parent design:** [2026-08-12-phase2-auth-and-roles-design.md](2026-08-12-phase2-auth-and-roles-design.md) §1 ("Database: `profiles` table + role-aware RLS")
**Roadmap reference:** [implementation-roadmap.md](../../implementation-roadmap.md) — Phase 2, Sub-plan 1.

## Goal

Lay the database groundwork for real Supabase Auth roles: a `profiles` table keyed to `auth.users`, a `current_user_role()` helper, and role-aware RLS policies replacing Phase 1's permissive `_allow_all` policies on all 5 existing tables. This sub-plan is schema-only — no middleware, login UI, or PIN removal yet (those are sub-plans 2 and 3). The app's runtime behavior doesn't change: PINs still gate deletes until sub-plan 3.

## Scope

### 1. Migration changes

Edited in place in `supabase/migrations/0001_phase1_shipments_and_config.sql`, per the project's pre-production single-master-migration policy:

- **`profiles` table:**
  ```sql
  create table profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    role text not null check (role in ('admin', 'user', 'other')),
    created_at timestamptz not null default now()
  );
  ```
- **RLS on `profiles`:** enabled; a single `SELECT` policy `using (auth.uid() = id)` — a user can read only their own row. No `INSERT`/`UPDATE`/`DELETE` policy for the `authenticated` role — role assignment happens server-side only (Supabase dashboard, SQL, or MCP), never through the app.
- **`current_user_role()` helper:**
  ```sql
  create function current_user_role()
  returns text
  language sql
  security definer
  stable
  set search_path = pg_catalog, public
  as $$
    select role from profiles where id = auth.uid();
  $$;
  ```
  `security definer` is required so the function can read `profiles` on behalf of the calling policy regardless of the caller's own row-level access — it only ever returns the single scalar role for the current `auth.uid()`, not arbitrary rows, so this does not widen access beyond intent.
- **Replace the 5 existing `_allow_all` policies** (`shipments`, `toll_eligible_locations`, `toll_eligible_tenders`, `products`, `loading_party_names`) with:
  - `SELECT`: any authenticated user — `using (auth.role() = 'authenticated')` — all 3 roles can read.
  - `INSERT` / `UPDATE` on `shipments`: `admin` or `user` — `using (current_user_role() in ('admin', 'user'))`, same `with check`. This is a single policy covering both normal edits and soft-delete (`UPDATE ... SET deleted_at`); the finer "only `admin` may soft-delete" rule is enforced in the `deleteShipment` Server Action in sub-plan 3, not in RLS.
  - `INSERT` / `UPDATE` on the 4 config-list tables (`toll_eligible_locations`, `toll_eligible_tenders`, `products`, `loading_party_names`): `admin` only — `using (current_user_role() = 'admin')`, same `with check`.
  - No `DELETE` policy on any table — the app never issues a hard `DELETE`, only soft-delete via `UPDATE`.
- **Header comment update:** the migration's current top-of-file comment states permissive RLS is a placeholder "tightened in Phase 6" — update to reflect this is done now, in Phase 2 sub-plan 1.

### 2. Three test accounts

Since the app has no self-service signup page (and never will, per the parent design doc), three accounts are created now via Supabase MCP so later sub-plans (session plumbing, PIN removal, manual/browser verification) have working logins from day one, without needing separate account-provisioning steps later.

Supabase's password-based auth requires an email- or phone-shaped identity — there is no bare-username mode without a custom mapping layer, which is out of scope here (a legitimate future feature, not a quick addition). Synthetic, non-deliverable emails are used as stand-ins for account names:

| Login email | Password | `profiles.role` |
|---|---|---|
| `admin@transportledger.test` | `Admin@123` | `admin` |
| `user@transportledger.test` | `User@123` | `user` |
| `other@transportledger.test` | `Other@123` | `other` |

Created directly via the Supabase Auth Admin API (through MCP tooling), each with a matching `profiles` row inserted with the corresponding role. These are test/development credentials, not committed to any file in the repo — recorded only in the MCP session and communicated to the user directly.

### 3. Verification

RLS policies are pure SQL evaluated by Postgres — there is no JS function to unit-test. `getCurrentProfile()` / `hasRole()` (sub-plan 2) are where a normal Vitest/Jest test becomes possible for this feature area.

For this sub-plan:
- The migration is reviewed by inspection against the Admin/User/Other role matrix (§ below) before being applied.
- No automated test is added for the SQL itself in this sub-plan.
- An MCP-driven SQL verification pass (simulating `auth.uid()` per role via `request.jwt.claims`, then attempting `SELECT`/`INSERT`/`UPDATE` per table and confirming allow/deny matches the matrix) is a deferred follow-up, run later at the user's call, before sub-plan 3 relies on these policies for real.
- Proper pgTAP or integration-level RLS tests are a candidate for a later phase, not introduced here.

## Role matrix (reference, applies from Phase 2 onward)

| Action | Admin | User | Other |
|---|---|---|---|
| Read `shipments` / config lists | Yes | Yes | Yes |
| Create/edit `shipments` | Yes | Yes | No |
| Soft-delete `shipments` (enforced in Server Action, sub-plan 3) | Yes | No | No |
| Create/edit config lists | Yes | No | No |
| Soft-delete config lists (enforced in Server Action, sub-plan 3) | Yes | No | No |
| Read own `profiles` row | Yes | Yes | Yes |
| Write any `profiles` row (client-side) | No | No | No |

## Out of scope for this sub-plan

- `src/middleware.ts`, session refresh, route protection (sub-plan 2).
- `/login` page, `signInWithPassword` flow (sub-plan 2).
- `getCurrentProfile()` / `hasRole()` server-side helpers (sub-plan 2).
- Removing PIN parameters/prompts from `deleteShipment`, `addConfigValue`, `deleteConfigValue` (sub-plan 3).
- Role-gating the Entries/Settings UI (sub-plan 3).
- Any automated RLS test suite (pgTAP or equivalent) — deferred to a later phase per user decision.

## Testing / exit criteria for this sub-plan

- Migration file updated, reviewed by inspection against the role matrix above.
- `npm test` (existing suite) still passes — no application code changes in this sub-plan, so no regressions expected.
- `tsc` / lint clean (no application code touched, but confirmed anyway per the project's standing bar).
- 3 test accounts exist in `auth.users` with matching `profiles` rows, confirmed via MCP query.
- Deferred: MCP-driven RLS allow/deny verification pass (user's call, before sub-plan 3).
