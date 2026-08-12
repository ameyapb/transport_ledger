# Phase 2: Auth & Roles — Design

**Date:** 2026-08-12
**Roadmap reference:** [implementation-roadmap.md](../../implementation-roadmap.md) — replaces the old Phase 6 slot; promoted to Phase 2 so the app can be deployed to a client behind real login instead of PIN prompts. Dashboard/Documents/Generate Bill/Trash each shift down one phase number (old Phase 2 to 5 become Phase 3 to 6).

## Why this moved

The original roadmap deferred real auth to the very end (Phase 6), gating destructive actions with a single shared PIN (`process.env.DELETE_PIN`) in the meantime. That was fine for local development, but the user now wants to deploy to Vercel for a client to see, and a bare PIN prompt on a public URL is a materially weaker posture than a login wall for an app holding real financial ledger data. Auth is promoted ahead of Dashboard/Documents/Bills/Trash so every phase from here on is built directly against real sessions and roles, rather than PIN-gated first and retrofitted later.

## Goal

Replace every PIN-gated action with Supabase Auth + a 3-role permission model (Admin / User / Other), gate the entire authenticated app shell behind login, and remove PIN-based authorization from the codebase entirely (not left as a fallback).

## Decisions (confirmed with user)

- **PINs are fully replaced**, not layered under auth. No PIN prompt survives anywhere in the app after this phase.
- **Everything behind login.** No route under `(shell)` is reachable without a session — including Dashboard once it exists. No public read-only view.
- **Accounts are manually provisioned.** No self-service sign-up page. Accounts are created by the user directly (Supabase dashboard or a short one-off script), one per real person (self, client, any staff).
- **Role source of truth: a `profiles` table**, keyed by `auth.users.id`, with a `role` column. Not Supabase Auth's `user_metadata` — a real table is easier to query/join from Server Components and Server Actions, and easier to audit.
- **Role matrix applies now to Phase 1's actual surface** (Entries, Settings) and is the pattern later phases build against:
  - **Admin** — create/edit/delete entries, manage Settings config lists.
  - **User** — create/edit entries, no delete, no Settings.
  - **Other** — read-only everywhere.
- **Auth method: Supabase email/password only.** No OIDC/social providers for now.
- **Login UI**: functional first pass now; the uiverse-sourced visual treatment is picked together at implementation time (same "shop together" pattern Phase 0 used for the rest of the UI), not decided in this doc.

## Current state (confirmed by reading the code)

- `src/lib/supabase/client.ts` / `server.ts` already use `@supabase/ssr` (`createBrowserClient` / `createServerClient`), the correct base for Supabase Auth in Next.js App Router. `server.ts` already has a comment anticipating this: *"setAll called from a Server Component; ignore, middleware refreshes sessions instead"* — middleware doesn't exist yet, so today that refresh never happens.
- No `middleware.ts` exists. No route is currently protected — `(shell)` is reachable by anyone with the URL.
- PIN checks exist in exactly two Server Action files, both comparing a client-submitted string against `process.env.DELETE_PIN`:
  - `src/lib/actions/delete-shipment.ts` — `deleteShipment(id, pin)`.
  - `src/lib/actions/config-list.ts` — `addConfigValue(table, value, pin)` and `deleteConfigValue(table, id, pin)`.
- PIN entry is a plain `window.prompt("Enter delete PIN")` call at `src/app/(shell)/entries/entries-page-client.tsx:116`, and similarly in `src/components/settings/config-list-editor.tsx`. Neither is a dedicated dialog component.
- Related constants live in `src/lib/constants/shipment.ts`: `DELETE_SHIPMENT_ERROR_INVALID_PIN`, `CONFIG_LIST_ERROR_INVALID_PIN`.
- All 5 tables in `supabase/migrations/0001_phase1_shipments_and_config.sql` (`shipments`, `toll_eligible_locations`, `toll_eligible_tenders`, `products`, `loading_party_names`) have RLS enabled with an explicit `_allow_all` policy (`USING (true) / WITH CHECK (true)`), and the migration file's own header comment states this is intentional *"because no [auth exists yet]"* — this phase is exactly what that comment was waiting for.
- `saveCustomLoadingParty` / the generalized `saveCustomConfigValue` (entry-form inline "Other" add) is explicitly PIN-free today, by prior design decision (sub-plan 4 doc) — it's a low-stakes convenience path, not a delete. This phase reclassifies it as "requires a session" (any authenticated role, since it's part of normal data entry) rather than "requires Admin."

## Scope

### 1. Database: `profiles` table + role-aware RLS

Added to the single pre-production master migration file (`supabase/migrations/0001_phase1_shipments_and_config.sql`), per the project's migration policy:

- `profiles` table: `id uuid primary key references auth.users(id) on delete cascade`, `role text not null check (role in ('admin', 'user', 'other'))`, `created_at timestamptz not null default now()`.
- RLS on `profiles`: a user can read their own row (`USING (auth.uid() = id)`); no client-side insert/update policy — role assignment happens server-side (Supabase dashboard/SQL) only, never through the app.
- The 5 existing `_allow_all` policies are replaced with role-aware policies:
  - `SELECT` on all 5 tables: any authenticated user (all 3 roles can read).
  - `INSERT`/`UPDATE` on `shipments`: `admin` or `user` roles.
  - Soft-delete (`UPDATE` setting `deleted_at`) on `shipments`: `admin` only.
  - `INSERT`/`UPDATE`/soft-delete on the 4 config-list tables: `admin` only.
- A `current_user_role()` SQL helper (reads `profiles.role` for `auth.uid()`) factors out the repeated subquery across policies — single place to change if the role model evolves, per the DRY rule in CLAUDE.md.

### 2. Middleware: session refresh + route protection

New `src/middleware.ts`, following the standard `@supabase/ssr` middleware pattern (refresh session cookies on every request, matched against the existing `createSupabaseServerClient` cookie plumbing):
- Runs on all routes except static assets and `/login`.
- Unauthenticated request to anything under `(shell)` redirects to `/login`.
- Authenticated request to `/login` redirects to `/entries` (the current default landing tab).

### 3. Login page

- New `src/app/login/page.tsx`, outside the `(shell)` route group (no sidebar/shell chrome).
- Email/password form calling Supabase Auth's `signInWithPassword` from a Server Action, setting the session cookie via the existing SSR client.
- Visual design deferred to implementation time per the user's decision above; functionally complete first pass uses existing shadcn primitives.
- A logout action (clears session, redirects to `/login`) added to the shell header, next to the existing Settings icon.

### 4. Role-checking helper

- New `src/lib/auth/get-current-profile.ts` (or similar): a single server-side helper — `getCurrentProfile()` — that reads the session via `createSupabaseServerClient` and returns `{ id, role } | null`. Every Server Action that currently checks a PIN calls this instead.
- A small `hasRole(profile, allowedRoles)` helper (or equivalent) centralizes the "is this role allowed to do X" check so it isn't reimplemented ad hoc per action — extracted now since it's needed by at least `delete-shipment.ts` and `config-list.ts` simultaneously (the DRY trigger point per CLAUDE.md).

### 5. Removing PINs (not layering on top)

- `deleteShipment(id, pin)` becomes `deleteShipment(id)` — drops the `pin` parameter entirely, calls `getCurrentProfile()` and requires `admin`.
- `addConfigValue(table, value, pin)` / `deleteConfigValue(table, id, pin)` drop `pin`, require `admin`.
- `window.prompt("Enter delete PIN")` call sites in `entries-page-client.tsx` and `config-list-editor.tsx` are deleted outright (not replaced with a different prompt) — a role-gated action just fires, or the control is hidden/disabled for roles that can't use it.
- `DELETE_SHIPMENT_ERROR_INVALID_PIN`, `CONFIG_LIST_ERROR_INVALID_PIN` constants and the `DELETE_PIN` env var are removed. New shared "not authorized" error constant(s) replace them.
- Non-Admin roles don't just get a rejected action — the delete affordance (button/icon) itself is not rendered for roles that can't use it, determined from the current user's role fetched alongside the rest of the page's server-side data.

### 6. Applying roles to the Entries/Settings UI

- Entries page: delete action visible/enabled for `admin` only; create/edit available to `admin` and `user`; `other` sees the table and entry form read-only (no New/Edit affordances rendered).
- Settings page: entire `/settings` route restricted to `admin` — `user`/`other` requests redirect away (to `/entries`), matching how the role matrix treats Settings as admin-only rather than merely delete-gated. No read-only Settings view is built in this phase.

## Testing

- `get-current-profile.test.ts` — session present/absent, role read correctly.
- `delete-shipment.test.ts` updated: PIN-based cases replaced with role-based cases (admin succeeds, user/other rejected, no session rejected).
- `config-list.test.ts` updated the same way for `addConfigValue`/`deleteConfigValue`.
- Middleware behavior covered by an integration-style test if the existing test setup supports it; otherwise verified manually in a real browser (redirect-when-signed-out, redirect-when-signed-in-at-login) since Next.js middleware testing typically needs a running server.
- Full `npm test` passes; `tsc`/lint clean, matching the bar every prior sub-plan met.

## Out of scope

- OIDC/social login providers.
- Self-service sign-up flow.
- Password reset flow (can be added later via Supabase Auth's built-in flow if the client needs it; not blocking for a small manually-provisioned user set).
- Applying the role matrix to Dashboard/Documents/Generate Bill/Trash — those phases don't exist yet; they're built against this role model directly when their turn comes, per the roadmap renumbering.
- Final uiverse-sourced visual design for the login page (decided together at implementation time).

## Roadmap document changes

`docs/implementation-roadmap.md` needs:
- Phase 2 replaced with this Auth & Roles phase; old Phases 2-5 renumbered to 3-6.
- The "Auth policy" bullet in the stack-decisions header updated (currently says "no login/signup UI until Phase 6").
- Each renumbered phase's soft-delete/PIN language updated to reference role checks instead of PIN prompts, since PINs no longer exist after Phase 2.

`CLAUDE.md`'s "Delete/soft-delete policy" line (*"every feature that adds a delete button implements soft-delete (`deletedAt`) + a PIN prompt... from the start"*) needs updating once this phase ships, since PIN prompts stop being the mechanism — soft-delete stays, PIN is replaced by role check. This edit happens as part of implementing this phase, not this design doc, per CLAUDE.md's own rule to update it in the same change that changes the workflow.
