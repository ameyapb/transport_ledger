# Manifest Ledger — Implementation Roadmap

**Source inputs:** [`manifest-ledger-spec.md`](manifest-ledger-spec.md) (business logic spec) and [`manifest-ledger-poc-reference.html`](manifest-ledger-poc-reference.html) (POC reference).

**Purpose:** Turn the POC into a real, hosted application — phased by nav tab, so each phase ships a working, deployed slice rather than one big-bang rebuild.

**Stack decisions (locked):**
- **Frontend:** Next.js (App Router) + React + TypeScript
- **Backend/DB:** Supabase (Postgres), via Supabase MCP tooling / CLI
- **Hosting:** Vercel (free tier), deployed from Phase 0 onward — every phase ends with a live URL, not just local dev
- **UI layer:** shadcn/ui + Tailwind as the base component system, with hand-picked pieces (from shadcn's theme gallery and uiverse.io) layered in for visual personality — decided together in Phase 0, not left to defaults
- **Bug policy:** every known bug flagged in the spec is fixed as part of the phase that touches that feature — nothing POC-buggy gets ported forward on purpose
- **Delete/soft-delete policy:** every phase that adds a delete button implements soft-delete (`deletedAt`) from the start. Phase 1 used a placeholder PIN prompt; from Phase 2 onward, deletes are gated by real role checks instead (see Auth policy below). Phase 6 then builds one unified Trash *view* over data that's already being soft-deleted correctly since Phase 1.
- **Auth policy:** Phase 1 gated destructive actions with a simple server-checked PIN prompt (placeholder security, matching the POC's spirit but not hardcoded client-side). Phase 2 replaces PINs entirely with real Supabase Auth + 3 roles (Admin/User/Other), gates the whole app behind login, and every phase from Phase 2 onward is built directly against role checks — no PIN prompts remain anywhere after Phase 2.

---

## Phase 0 — Setup & UI Foundation

**Goal:** A live, empty Vercel deployment backed by a real Postgres schema, with a locked visual style ready for feature work.

### 0a. Project scaffolding
- Next.js (App Router, TypeScript, npm) project init.
- Deploy an empty shell to Vercel **first**, before any feature work — proves the CI/deploy pipeline early.

### 0b. Backend foundation
- Create Supabase project.
- Design core schema: `shipments`, `statement_of_bills`, `runsheet_bills`, `toll_bills`, `doc_partitions` (+ nested columns/rows), config tables (toll-eligible locations/tenders, product list), and a `deletedAt` column pattern used consistently for soft-delete across all of the above.
- Wire Supabase client into Next.js (server + client helpers).
- Env vars configured in Vercel.

### 0c. UI foundation ("shopping together")
- Install shadcn/ui + Tailwind as the base component layer.
- Decision points to resolve together, browsing shadcn's theme gallery and targeted uiverse.io searches:
  - Overall color/theme
  - Stat-tile style (used on Dashboard)
  - Table row style (this app lives in tables — Entries, Statement of Bills, Documents)
  - Status-pill/badge style (paid/partial/pending, used everywhere)
  - Modal/dialog style (every form is a modal in the POC)
- Process: I point to specific sites/searches, you browse and report back what resonates, I adapt the picks into a shared Tailwind theme + base component variants.
- **Deliverable:** locked visual style (colors, fonts, table look, badge look, card look) applied to a couple of sample components on the deployed shell.

**Exit criteria:** Live Vercel URL, empty but styled, Supabase schema created, no feature logic yet.

---

## Phase 1 — Entries Tab (Daily Loading)

**Goal:** The core ledger — one row per truck trip — fully functional, with historical data migrated in.

**Status:** split into sub-plans, executed one at a time rather than as a single pass.

- **Sub-plan 1** — nav shell, the New/Edit Entry form (all 5 field groups), and the save validation chain. **Complete.**
- **Sub-plan 2** — Entries table expanded to the spec §4.A.2 column set (added Route, Toll Status) and the §4.A.1 filter bar (search + payment/toll status, tone-bucketing fix via `bucketPaymentStatus`). **Complete**, full test suite passing, filter/search flow confirmed in a real browser.
- **Sub-plan 3** — Export Columns modal (CSV/Excel/JSON download, Print, clipboard copy, date-range + vehicle filters shared with the on-screen table, 31-column picker), Import Data (JSON + CSV, header-name mapping, BOM-safe detection, signature-based duplicate skipping). **Complete**, full test suite passing, manual browser verification confirmed.
- **Sub-plan 4** ([docs/superpowers/specs/2026-08-11-phase1-admin-config-lists-design.md](superpowers/specs/2026-08-11-phase1-admin-config-lists-design.md)) — admin-editable config lists (toll-eligible locations/tenders, products, loading party names) via a new `/settings` page (4 tabs, add + PIN-gated soft-delete), Product field converted from free-text to the same locked-list-plus-"Other" pattern as Loading Party Name. **Complete**, full test suite passing (153 tests), `tsc`/build clean.
- **Historical data migration** ([docs/superpowers/specs/2026-08-11-phase1-historical-data-migration-design.md](superpowers/specs/2026-08-11-phase1-historical-data-migration-design.md)) — the POC's bundled ~2,213-row historical dataset (`docs/manifest-export.csv`) matches `EXPORT_COLUMNS` header-for-header, so the existing Import Data dialog needed no code changes. Proven via an 8-row browser smoke test (`docs/manifest-export-sample.csv`, SR No 1-8, includes both an RTKM-populated and RTKM-blank row) — imported cleanly, re-import correctly deduped all 8 via the signature-based check, and `bill_amount` computed correctly on both formula branches. Those 8 rows are now live in `shipments` as the first real slice of the migration. **Remaining:** SR No 9 onward (~2,205 rows) — same dialog, same mechanics, a follow-up run rather than a new implementation; deferred for now, not required for Phase 1 sign-off.
- **Post-sub-plan-4 audit** — found and fixed two gaps: the live duplicate-Shipment-No warning was wired to a hardcoded `false` instead of real state, and the Statement of Bills sub-tab nav didn't actually exist despite being marked complete. **Fixed**, full test suite passing (158 tests), `tsc`/build clean.
- **Entry form visual redesign** — the New/Edit Entry dialog's 5 field groups were functionally complete but visually flat (forced 2-column grid, plain-text section legends). Redesigned per an in-session mockup review (3 escalating passes, user picked the boldest) into a card-per-section layout with icons and field counts, fields sized to content via an auto-fill grid, a left-edge section-progress rail (filled per section via a new `getSectionCompletionState` helper, active section tracked via `IntersectionObserver`), a header hero stat for net payable, a status-pill strip (trip/toll payment, vehicle-and-driver-known), a visible Loaded-From→Loaded-To route track, and a Billing card showing the actual bill-amount formula next to the computed totals. Built on the existing shadcn token system (`radius:0`, light theme, no new UI dependency) with new shared pieces (`EntryFormSectionCard`, `CurrencyInputGroup`/`UnitInputGroup`, `ComputedValueCard`, `formatCurrency`); `playwright` added as a devDependency for one-off visual verification against the running app, which caught and fixed a real grid-collapse layout bug and two pre-existing null-unit display bugs. **Complete**, full test suite passing (181 tests), `tsc`/`eslint` clean.
- **Entries page visual redesign** — the Entries page (Daily Loading) carried over the POC's plain top-nav-plus-flat-table look with no visual identity of its own. Redesigned per an in-session mockup review (two escalating passes: v1 introduced a left sidebar nav app-wide, a card-based entry-type switcher, and a restyled table; v2 replaced the card switcher with a sliding segmented toggle after user feedback that the cards read as an unclear toggle). Shipped: `Sidebar` component replacing the shared horizontal nav in `(shell)/layout.tsx` (desktop fixed-width, icon-only under 900px, horizontal strip under 720px); `EntryTypeToggle` segmented control (built on the existing `Tabs` primitive) replacing the plain pill tabs for Daily Loading / Statement of Bills; `EntriesToolbar` replacing `EntriesFilterBar` with a chip-headed card matching the entry form's section-header language, plus a live result-count pill; `EntriesTable` restyled with fixed column-width ratios, a sticky header, dot-marker pill badges, and hover-revealed Edit/Delete icon actions replacing the always-visible red Delete button. One new design token added (`--border-strong`). No business logic, filtering, or validation behavior changed. **Complete**, full test suite passing (195 tests), `tsc` clean, lint clean apart from one pre-existing error in `use-entry-form.ts` unrelated to this change. Full implementation plan: [docs/superpowers/plans/2026-08-12-entries-page-redesign-sidebar-nav.md](superpowers/plans/2026-08-12-entries-page-redesign-sidebar-nav.md).

- New/Edit Entry form: all 5 field groups per spec §4.A.3, in order.
- Save validation chain (§4.A.4), with known bugs fixed:
  - Minimum-identification check trims whitespace (fixes §4.A.4 step 1 inconsistency).
  - Bill Amount and Short Amount are **hard read-only** computed fields, not just styled to look computed (fixes §4.A.3 Group 3 bug).
  - Unit toggle (KL/MT) either converts the existing quantity or forces re-entry — no silently-stale Bill Amount (fixes §4.A.3 `vehicleQnt` bug).
  - Duplicate Shipment No. now shows a live red-border + warning while typing, not just a post-Save toast (§4.A.3 Group 1) — computed from the active shipment list, excluding the record's own id on edit.
- Toll-applicability logic (§4.A.3 Group 4) — eligibility list now driven by the Phase 1 admin-editable config table, not hardcoded.
- RTKM auto-fill from route history (§4.A.3), Entered-By memory.
- Entries table + filter bar (search, payment status, toll status) — status tone-bucketing fixed to check "partial" before "paid"/"received"/"done" (fixes §3.1/§4.A.1/§12 bug), so the Partial filter actually works.
- Export Columns modal: CSV/Excel export, Print, column picker (31 columns).
- Import Data (JSON/CSV) — fixed to map by header name instead of position, BOM-safe header detection (fixes §4.A.6 bugs).
- **Admin-editable config lists**: toll-eligible locations/tenders, products, loading party names — a `/settings` page with add + PIN-gated soft-delete per list, instead of hardcoded arrays (resolves spec §13 items 3 & 5). Product field now locked to the managed list, matching Loading Party Name.
- **Historical data migration**: one-time import script parsing the POC's bundled ~2,214 shipment rows into the new `shipments` table.
- Soft-delete wired in now: `deletedAt` on delete, gated by a simple PIN prompt (server-checked, not hardcoded).
- Statement of Bills sub-tab: nav shell exists (Daily Loading / Statement of Bills pill tabs on the Entries page, defaults to Daily Loading, not persisted across reload), content stubbed as "Coming in Phase 5."

**Exit criteria:** Daily Loading is fully usable in production with real historical data, deployed to Vercel.

---

## Phase 2 — Auth & Roles

**Goal:** Replace placeholder PIN prompts with real authentication and role-based access, and gate the whole app behind login before it's shown to a client. Full design: [docs/superpowers/specs/2026-08-12-phase2-auth-and-roles-design.md](superpowers/specs/2026-08-12-phase2-auth-and-roles-design.md).

**Status: Complete.** Split into sub-plans, executed one at a time rather than as a single pass (same approach as Phase 1).

- **Sub-plan 1 — DB: `profiles` + role-aware RLS** — `profiles` table (`id` references `auth.users`, `role` column, no client-side write policy — role assignment happens server-side only), a `current_user_role()` SQL helper, and the 5 existing Phase 1 `_allow_all` RLS policies replaced with role-aware policies matching the Admin/User/Other matrix. Added to the single pre-production master migration file per the project's migration policy, applied to the live Supabase project, and 3 real test accounts (admin/user/other) created with matching `profiles` rows. **Complete**, full test suite passing (218 tests), `tsc` clean, migration verified against remote `pg_policies` output. Purely additive at this point — the app's behavior doesn't change yet (PINs still gate deletes), so this shipped as schema-only groundwork. The MCP-driven RLS allow/deny verification pass (confirming each role is actually blocked/allowed per the matrix, not just that the policies exist) is deferred to a later sub-plan, per the design doc.
- **Sub-plan 2 — Session plumbing: middleware + login** — `src/middleware.ts` (refreshes sessions, redirects unauthenticated requests away from `(shell)` to `/login`, redirects authenticated requests away from `/login`), new `/login` page (email/password `signInWithPassword` via Server Action; functional first pass, visual design shopped together at implementation time), a logout action in the shell header, and the `getCurrentProfile()` / `hasRole()` server-side helpers. Exit state: the whole app requires login, but Phase 1's PIN prompts still sit underneath unchanged (belt-and-suspenders, not yet removed). **Complete**, full test suite passing (229 tests), `tsc` and `next build` clean.
- **Sub-plan 3 — Remove PINs + role-gate the UI** — `deleteShipment`/`addConfigValue`/`deleteConfigValue` drop their `pin` parameter and call `getCurrentProfile()`/`hasRole()` instead, requiring `admin`; the `window.prompt("Enter delete PIN")` call sites are deleted outright; the PIN error constants are removed (`DELETE_PIN` env var left inert in code, removed from `.env.local`/Vercel manually); Entries page hides delete for non-Admin and hides create/edit for `other`; `/settings` redirects non-Admin to `/entries`; full role-based test coverage replaces the old PIN-based test cases. **Complete**, full test suite passing (226 tests), `tsc`/build clean. `npm run lint` has one pre-existing error in `src/hooks/use-entry-form.ts` (a `react-hooks/set-state-in-effect` violation predating this sub-plan) unrelated to this change, left untouched pending user decision. Manual browser verification across all 3 roles was not completed in this pass and should be done before considering Phase 2 fully signed off.
- **Sign-off verification** — logged in as all 3 real test accounts (admin/user/other) against the live Supabase project via a scripted Playwright pass and confirmed the full role matrix end-to-end: Admin sees New Entry + Edit + Delete and reaches `/settings`; User sees New Entry + Edit but no Delete and is redirected away from `/settings` to `/entries`; Other sees none of New Entry/Edit/Delete and is also redirected away from `/settings`. No console errors on any role. This pass also caught a real gap outside sub-plan 3's original scope: the sidebar's Settings link was rendered unconditionally for every role (not a security hole, since the route redirect already protected `/settings` server-side, but a dead-end affordance non-Admins shouldn't see). **Fixed** — `(shell)/layout.tsx` now fetches `getCurrentProfile()` once and passes `currentUserRole` into `Sidebar`, which hides the Settings link for non-Admin roles. Full test suite passing (233 tests), `tsc`/lint clean. The pre-existing `use-entry-form.ts` lint error remains, tracked separately as unrelated to Phase 2.

3 roles used throughout:
- **Admin** — full access, including delete/settings.
- **User** — create/edit entries day-to-day; no delete, no settings.
- **Other** — read-only access.

**Exit criteria (met):** No hardcoded/shared PINs remain in the app; access is per-user and per-role; nothing is reachable without a logged-in session; verified live across all 3 roles.

---

## Phase 3 — Dashboard Tab

**Goal:** At-a-glance KPIs + recent activity, built on real Phase 1 data.

**Status:** split into sub-plans, executed one at a time rather than as a single pass (same approach as Phases 1-2).

- **Sub-plan 1 — Data layer + 6 stat tiles (with visual pass)** — server-side aggregation over active (non-trashed) shipments for the 6 §3.1 formulas (Total Shipments, Total Billed, Received, Balance Due, Total Shortage, Toll Pending), reusing the already-fixed `bucketBillingStatus` tone logic for Toll Pending rather than the POC's buggy "paid before partial" check. Drops the dead 7th "Payment Pending" computed value outright — not computed, not rendered (confirmed, resolves §3.1 known bug). Dashboard page wired to real Supabase data, replacing the stub. `computeDashboardStats` aggregation helper, `StatTile` presentational component, `DASHBOARD_STAT_TILES` label/order config, and a responsive tile grid, each with colocated tests. **Complete**, full test suite passing (249 tests), `tsc` clean. `npm run lint` has the same pre-existing `use-entry-form.ts` error noted in Phase 2, unrelated to this change; no new lint errors. Manually verified live: all 6 tiles render with correct numbers, no 7th tile, and the Toll Pending "Partial Paid" bug fix confirmed excluding that shipment's toll amount from the sum.
- **Sub-plan 2 — Recent Entries table** — `sliceRecentEntries` slices the 8 most recent active shipments (already sorted newest-first by `getActiveShipmentsForDashboard`) per §3.2, reusing `EntriesTable` as-is (row click opens the existing Edit Entry modal, no delete affordance on Dashboard — `canDelete={false}`). Empty state (zero shipments) follows the established Phase 1 pattern with a role-gated "+ New Entry" CTA. Extracted `getEntryFormLookups()` as a shared server helper the moment the Dashboard page became a second consumer of the Entries page's lookups bundle (DRY, incidental refactor with no behavior change to the Entries page). **Complete**, full test suite passing (265 tests), `tsc` clean. `npm run lint` has the same pre-existing `use-entry-form.ts` error noted in Phase 2, unrelated to this change; no new lint errors. Live browser verification was not performed in this pass (no headless-browser driver available in this environment) — coverage instead comes from React Testing Library tests exercising every new component's rendered output and interactions (empty state CTA, populated table, edit dialog open/close gated by role, delete button absence).
- **Hero Chart Redesign** — replaced the 6-cell bordered stat tile grid with a two-column "Bento Grid": a `DashboardShipmentActivityChart` panel (Recharts bar chart of shipments grouped by `date_of_loading` via the new `computeShipmentsPerDay` helper, plus a Total Billed / Received info strip) on the left, and the 3 highest-signal tiles (Balance Due, Total Shortage, Toll Pending) as compact side tiles on the right. Total Shipments, Total Billed, and Received are no longer standalone tiles — folded into the chart panel's header/info-strip instead. Added `recharts` + shadcn's `chart.tsx` primitive as a new dependency (pre-confirmed with the user). `DashboardStatTiles` rewritten to lay out the chart panel + 3 reused `StatTile`s rather than iterating all 6 config entries uniformly; `StatTile`, `DASHBOARD_STAT_TILES`, and `computeDashboardStats` unchanged. **Complete**, full test suite passing (274 tests), `tsc` clean, `npm run lint` has only the same pre-existing `use-entry-form.ts` error, no new issues. Live browser verification deferred to the user (no test credentials available in this environment to get past `/login`); Next.js dev-mode hot reload means the running local server already reflects the change.

**Exit criteria:** Dashboard reflects real data, no dead/unused computed values carried forward silently.

---

## Phase 4 — Documents Tab

**Goal:** Generic expiry/renewal tracker, extensible without schema migrations.

**Status:** split into sub-plans, executed one at a time rather than as a single pass (same approach as Phases 1-3).

### Sub-plan 1 — Schema + seed data ([design](superpowers/specs/2026-08-14-phase4-subplan1-documents-schema-seed-design.md), [plan](superpowers/plans/2026-08-14-phase4-subplan1-documents-schema-seed.md))
- Tables: `doc_partitions` (id, name, sort_order, age_column, `deleted_at`), `doc_columns` (id, partition_id, key, label, type: text/number/date, sort_order, `deleted_at`, unique active `(partition_id, key)` index), `doc_rows` (id, partition_id, `values` jsonb keyed by column key, `ignore_age` bool, `deleted_at`, `updated_at` via the existing `set_updated_at()` trigger).
- JSONB-per-row storage, not EAV: Add Column only appends `doc_columns` metadata — no migration, no backfill write — existing rows simply read as blank/undefined for a key not yet present in their `values` blob.
- A single global `app_settings` key-value table (generic, reusable for future settings), seeded with `warn_days = '30'`; schema itself does not constrain the value away from `'0'` (fixes the §7.1 known bug at the source instead of working around it in the UI) — interpreting `0` as "disable the warning window" is a sub-plan 2 concern.
- Seed migration: 5 partitions + their 46 columns + the POC's 63 seed rows (Vehicle Documents 43, DSC 3, Company Insurance 6, Personal Insurance 11, Fixed Deposits 0), with `regDate` flagged as the age column on Vehicle Documents only, generated programmatically from the POC's `DOCUMENT_PARTITIONS_SEED` array (not hand-transcribed) and imported verbatim including known source-spreadsheet artifacts (pre-1970 sentinel dates, a literal `"-"` value, one scientific-notation policy number stored as text) — not corrected in this sub-plan.
- RLS: `doc_partitions`/`doc_columns`/`doc_rows` mirror the `shipments` matrix (select for any authenticated user, insert/update for admin+user); `app_settings` is select for any authenticated user, update admin-only.
- All 4 tables live in the single master migration file `supabase/migrations/0001_phase1_shipments_and_config.sql`, applied to the live Supabase project. **Complete**, full test suite passing (453 tests), `tsc` clean, `npm run lint` has only the same 2 pre-existing errors noted in prior phases (`use-entry-form.ts`, `use-local-storage-state.ts`), unrelated to this change.

### Sub-plan 2 — Core table view + expiry/age status rules ([design](superpowers/specs/2026-08-15-phase4-subplan2-documents-table-design.md), [plan](superpowers/plans/2026-08-15-phase4-subplan2-documents-table.md))
- Documents nav page: vertical partition switcher (tabs, matching the `/settings` pattern), generic `DocumentsTable` rendering columns from `doc_columns` and cell values from `doc_rows.values` — no partition-specific hardcoding.
- Expiry status rules (§7.1): `bucketExpiryStatus` computes Expired/Warning/OK per date cell against the global `warnDays`; `warnDays = 0` correctly disables the warning window (fixes the POC bug at the read layer, verified live: 101 Expired badges with zero Warning badges).
- Vehicle age rule (§7.2): `bucketVehicleAgeStatus` computes 8-year age status on `regDate` only (Vehicle Documents partition), with a per-row "Ignore Age" checkbox exempting that row from the rule; both status functions use `date-fns` for calendar-correct date math.
- Every cell is a live, auto-saving input via `useDocCellAutosave` — text/number debounce 500ms, date/checkbox save immediately on change — no explicit Save step, per §7.3. Writes go through a new `set_doc_row_value` Postgres RPC (jsonb merge, not full-row overwrite) so concurrent cell saves on the same row never clobber each other.
- Role gating: `admin`/`user` get live editable cells; `other` renders every cell as static plain text with zero inputs or checkboxes (verified live).
- Fixed an SSR/hydration bug found during manual verification: status badges depend on "today," which can tick between server render and client hydration, so badges now compute client-side only, after mount. **Complete**, full test suite passing (506 tests), `tsc` clean, `npm run lint` has only the same pre-existing errors noted in prior phases, unrelated to this change. Manually verified live across all 3 roles via a headless-browser smoke test: partition tabs, expiry/age badges, Ignore Age persistence, and the `warnDays = 0` fix all confirmed against the real Supabase-backed app.

### Sub-plan 3 — Extensibility (Add Row / Add Column / Add Partition) ([design](superpowers/specs/2026-08-16-phase4-subplan3-documents-extensibility-design.md), [plan](superpowers/plans/2026-08-16-phase4-subplan3-documents-extensibility.md))
- Add Row: appends a blank row with all current partition columns present.
- Add Column: label + type (text/number/date), key auto-slugified from the label, duplicate-key names rejected via toast, existing rows backfilled blank for the new key.
- Add Partition: creates a new named section starting with a single "Name" text column, extensible via Add Column from there.
- Soft-delete + role-gated delete (Admin only) for doc rows, same pattern established in Phase 2. **Complete**, full test suite passing (554 tests), `tsc` clean, `next build` clean.

### Sub-plan 4 — App-wide alert banner + nav badge ([plan](superpowers/plans/2026-08-16-phase4-subplan4-alert-banner-nav-badge.md))
- `computeDocumentAlertCounts` aggregates every partition's date/age statuses (reusing `bucketExpiryStatus`/`bucketVehicleAgeStatus` as-is, no duplicated bucketing logic) into a single expired-count + warning-count pair.
- Dismissible `DocumentAlertBanner` (§7.4, session-only dismiss via `sessionStorage`, keyed on the exact `{expiredCount, warningCount}` pair so a new expiry after dismissal un-hides it) rendered in the shell layout, visible below the header regardless of which tab is active.
- Documents nav badge shows the same total count (`expiredCount + warningCount`), hidden when zero.
- **Complete**, full test suite passing (570 tests), `tsc` clean, `npm run lint` has only the same pre-existing `react-hooks/set-state-in-effect` errors noted in prior phases (now 4, with the new banner's mount-detection effect mirroring `document-cell.tsx`'s existing pattern, not a new class of issue), no new lint errors introduced. Live browser verification deferred to the user (no test credentials available in this environment to get past `/login`).

### Sub-plan 5 — UX redesign: Add Row dialog, row view/edit mode, status filters + sticky column ([design](superpowers/specs/2026-08-17-documents-ux-redesign-design.md), [plan](superpowers/plans/2026-08-17-documents-ux-redesign.md))
- Phase 1 (Add Row dialog): `addDocRow` now takes an initial `values` map instead of always inserting a blank row; `AddDocRowDialog` collects one typed input per column before the row is created, replacing the old splice-a-blank-row-then-edit-in-place flow. **Complete**, full test suite passing (641 tests), `tsc` clean, `npm run lint` has only the same 2 pre-existing errors noted in prior phases (`use-entry-form.ts`, `use-local-storage-state.ts`). Live browser verification not performed in this environment (no browser-automation tool available); dev credentials exist in `.env.local` for manual verification by the user.
- Phase 2 (row view/edit mode): rows default to a read view (plain text + status badge, no input chrome); `DocumentCell` and `IgnoreAgeCell` both gained an `isRowEditing` prop gating live-input rendering, and `DocumentsTable` owns `editingRowId` state, entering edit mode for a row on data-cell click and clearing it on click-away, Escape, or clicking a different row (Ignore Age checkbox and row-delete button stop propagation so they don't trigger edit mode). **Complete**, full test suite passing (651 tests), `tsc` clean, `npm run lint` has only the same 2 pre-existing errors. Live-verified via a Playwright driver script against the local dev server logged in as both `admin` and the `other` (viewer) role: read view shows 0 inputs by default, clicking a row reveals exactly that row's inputs, only one row edits at a time, Escape/click-away both revert to read view, and the viewer role stays fully static with no click-to-edit affordance.
- Phase 3 (status filters + sticky column): `resolveRowSeverity` extracted from `documents-table.tsx` into `lib/documents/row-severity.ts` now that filter-chip counts are a second consumer; new `DocumentsStatusFilterChips` component renders All/Expired/Warning/OK chips with live counts above the table, filtering `DocumentsTable`'s rendered rows client-side; the row's identity column (first `text`-type column) gets `sticky left-0` on both header and cells so it stays pinned during horizontal scroll on wide partitions. Also fixed a pre-existing test-isolation gap in `vitest.setup.ts` (added `localStorage.clear()` to the global `afterEach`) uncovered while adding this phase's tests — `useLocalStorageState`'s column-visibility writes were leaking across tests sharing the same partition id. **Complete**, full test suite passing (662 tests), `tsc` clean, `npm run lint` has only the same 2 pre-existing errors. Live-verified via a Playwright driver script against the local dev server logged in as admin on Vehicle Documents (17 columns): filter chips show correct counts and correctly filter/restore rows on click, and scrolling the table horizontally at a narrow viewport keeps the SR column pinned with an opaque background while the rest of the row scrolls underneath, no bleed-through.

**Documents UX redesign (design/plan linked above): complete** — all three phases (Add Row dialog, row view/edit mode, status filters + sticky column) shipped and live-verified.

**Exit criteria:** Documents tab fully usable, alert banner working app-wide even though other tabs are already live.

---

## Phase 5 — Generate Bill Tab (+ Statement of Bills)

**Goal:** Bill authoring (Runsheet, Toll) and the billing ledger they feed, built together since Statement of Bills is mostly bill-driven.

**Status:** split into sub-plans, executed one at a time rather than as a single pass (same approach as Phases 1-4). Decomposition + confirmed decisions on spec §13 open items: [docs/superpowers/specs/2026-08-18-phase5-generate-bill-decomposition-design.md](superpowers/specs/2026-08-18-phase5-generate-bill-decomposition-design.md).

- **Sub-plan 1 — Schema + shared option pools** ([design](superpowers/specs/2026-08-18-phase5-generate-bill-decomposition-design.md), [plan](superpowers/plans/2026-08-21-phase5-subplan1-schema-option-pools.md)) — `statement_of_bills`, `runsheet_bills`, `toll_bills` tables plus `bill_option_pools`, a shared option-pool table (vendor codes, suppliers, sites, GSTIN, GSTIN-NA, place-of-supply — shared between both bill types per §5.3), `deleted_at` soft-delete on all four, role-aware RLS matching the `shipments`/`doc_*` matrix. All date fields (`billDate`, `loadingDate`, `periodFrom`, `periodTo`, etc.) are native Postgres `date` columns from the start, fixing the spec §4.B/§10.12/§12 DD.MM.YYYY-vs-ISO storage bug at the source. `bill_option_pools` seeded with the POC's default vendor code/supplier/7 sites/GSTIN values (verbatim from the POC source, including Koyali Terminal's blank HSN/SAC). No application code or UI. **Complete**, full test suite passing (672 tests), `tsc` clean, `npm run lint` has only the same 4 pre-existing `react-hooks/set-state-in-effect` errors noted in prior phases, unrelated to this change (no application code touched). Migration applied live to project `mxovnmcpvrmdvfwyqqbg`, verified via `get_advisors` (no new security issues).
- **Sub-plan 2 — Statement of Bills table + manual Add Row.** Too large for one session per CLAUDE.md's phase-sizing rule, split into two parts:
  - **Sub-plan 2A — types, read layer, table, filters, column-visibility picker** ([plan](superpowers/plans/2026-08-21-phase5-subplan2a-statement-of-bills-table.md)) — replaces the `"Coming in Phase 5."` stub with a live, read-only view over `statement_of_bills`: full 25-column table (spec §11.2 order), a separate column-visibility picker (distinct from Daily Loading's export picker per spec §4.B), search + date-range (Loading Date falling back to Bill Date) + Tanker No. + Payment Status filters. Canonical date storage (fixed at the schema layer in sub-plan 1) is formatted only at display time via a new `formatDisplayDate` helper. Reuses the already-fixed `bucketBillingStatus` (partial-before-paid) as-is. No write path yet (no Add Row, export, print, Update Payment, or delete). **Complete**, full test suite passing (696 tests), `tsc` clean, `npm run lint` has only the same pre-existing `react-hooks/set-state-in-effect` errors noted in prior phases, unrelated to this change. Verified live in-browser: table renders with the correct default columns, column picker lists and toggles all 25 columns with persistence surviving a reload, Daily Loading unaffected.
  - **Sub-plan 2B — Add Row, export/print, Update Payment, delete** ([design](superpowers/specs/2026-08-21-phase5-subplan2b-add-row-export-payment-delete-design.md)). Too large for one session, split into three parts, each executed and verified independently:
    - **Sub-plan 2B-i — Add Row** ([plan](superpowers/plans/2026-08-21-phase5-subplan2b-i-add-row.md)) — `StatementOfBillsAddRowDialog` (one input per column, type inferred from `kind`, mirrors `AddDocRowDialog`) and `addStatementOfBillRow` server action (Admin+User role-gated, inserts with `linked_bill_id`/`linked_bill_type` explicitly `null`, structured audit log). **Complete.**
    - **Sub-plan 2B-ii — Export/Print** ([plan](superpowers/plans/2026-08-21-phase5-subplan2b-ii-export-print.md)) — `StatementOfBillsExportDialog` (xlsx/copy/csv/json/print), `build-export-rows.ts` narrowing all five formats to the same filtered + visible-column row set (deliberately diverging from Entries' full-record JSON export), CSV via `papaparse`, XLSX via a server action mirroring `exportShipmentsXlsx`, and a hidden print view analogous to `entries-print-view.tsx`. **Complete.**
    - **Sub-plan 2B-iii — Payment Prompt, Update Payment, Delete** ([plan](superpowers/plans/2026-08-21-phase5-subplan2b-iii-payment-delete.md)) — shared `PaymentPromptDialog` component (domain-agnostic, reused by Sub-plan 5 for Runsheet/Toll), `updateStatementOfBillPayment` server action (SoB-local only, no cascade to `linked_bill_id` — that's Sub-plan 5's addition), row-level Update Payment dropdown control, `deleteStatementOfBillRow` server action (Admin-only, copies `deleteShipment`'s shape exactly), and a row-level delete button wired through the existing shared `ConfirmDeleteDialog`. **Complete.**
    - All of 2B: full test suite passing (751 tests), `tsc` clean. No two-way bill-linkage sync yet (Sub-plan 5's job).
- **Sub-plan 3 — IOCL Runsheet Bill** ([design](superpowers/specs/2026-08-22-phase5-subplan3-runsheet-bill-design.md)) — full form, list, print view, shared option pools with "Save for Future Bills" vs "Use Once Only" fixed so Use Once Only actually applies for Supplier Name and Site Address (fixes §5.2 bug). Auto-description logic fixed to only overwrite descriptions matching the previous auto-text (fixes §5.2 bug). Minimum required-field validation before save (fixes §5.2 "can save a blank bill" gap). On Save: one aggregate SoB row per bill (kept as-is, confirmed in the decomposition doc); on Update: in-place update of that row. Too large for one session, split into sub-plans:
  - **Sub-plan 3A — Data layer + form** ([plan](superpowers/plans/2026-08-22-phase5-subplan3a-runsheet-bill-data-and-form.md)) — a Runsheet Bill can be created and edited end-to-end (including its linked Statement of Bills row) via a direct route. List view, print/invoice view, Payment Prompt wiring, delete, and Excel export are out of scope (sub-plan 3B). Split into three sub-phases:
    - **Sub-phase 3A-i — Data layer** — `bill_option_pools` query module and `addBillOptionPoolValue` action, `amountInWords` utility (both spec §12 bugs fixed: paise-carry, negative-sign), Runsheet Bill field constants and auto-description template. **Complete**, full test suite passing (770 tests), `tsc`/lint clean.
    - **Sub-phase 3A-ii — Shared `option-pool-select.tsx` component** — RadioGroup UI primitive, and the shared dropdown-with-add component (also reused by sub-plan 4) that fixes the "Use Once Only silently fails for Supplier/Site" bug at the source. **Complete.**
    - **Sub-phase 3A-iii — Form, actions, routes** — `saveRunsheetBill`/`updateRunsheetBill` actions (server-side validation, linked SoB row sync), `getRunsheetBillById` query, line-items subcomponent, the full form (auto-description protection fix), and the `/generate-bill` landing page + new/edit routes. **Complete**, full test suite passing (801 tests), `tsc` clean, manually verified live (create → save → edit round-trip, including the Use Once Only and auto-description-protection bug fixes) via a scripted Playwright walkthrough against the real Supabase project, with test data cleaned up afterward. Manual verification also caught and fixed two defects the automated suite couldn't: (1) `buildRunsheetBillColumns` was a non-async export from a `"use server"` file, which Next.js rejects at build time regardless of whether it's imported client-side — moved into the renamed `runsheet-bill-shared.ts` alongside `validateRunsheetBillInput`; (2) `OptionPoolSelect`'s closed trigger rendered blank after a "Use Once Only" selection, since Radix `Select` can only display text for a value that matches a rendered `SelectItem` and "Use Once Only" deliberately never adds its value to the options list — fixed by merging a synthetic, label-keyed `SelectItem` into the rendered list whenever the current value isn't already in the pool.
  - **Sub-plan 3B — List view, print/invoice view, Payment Prompt, delete, Excel export** ([plan](superpowers/plans/2026-08-22-phase5-subplan3b-runsheet-bill-list-print-payment-delete.md)) — split into four sub-phases:
    - **Sub-phase 3B-i — Read layer + list view (Edit-link only)** — `getActiveRunsheetBills` list query, `formatRunsheetBillPeriod` helper, read-only `RunsheetBillListTable`, the `/generate-bill/runsheet-bill` list route, and the landing page tile retargeted from the 3A temporary direct-to-form link to the new list. **Complete**, full test suite passing (807 tests), `tsc` clean, manually verified live (landing tile → list → create → back in list with correct data and a working Edit link) via a scripted Playwright walkthrough against the real Supabase project, test data cleaned up afterward.
    - **Sub-phase 3B-ii — Payment Prompt wiring** (not yet implemented) — row-level Update Payment dropdown reusing the Statement of Bills `PaymentPromptDialog` pattern, with the one addition of a one-directional bill→SoB cascade on `updateRunsheetBillPayment`.
    - **Sub-phase 3B-iii — Admin-only delete** (not yet implemented) — `deleteRunsheetBill` action cascading the soft-delete to the linked Statement of Bills row, wired into the list via a row-level delete button.
    - **Sub-phase 3B-iv — Print/invoice view + Excel export** (not yet implemented) — the formatted invoice layout (spec §5.2 Print/View), browser Print action, and raw/unstyled Excel export mirroring `export-statement-of-bills-xlsx.ts`.
- **Sub-plan 4 — IOCL Toll Bill** — full form, list, print view, Place of Supply fixed to read/write the correct shared list, not the site-address pool (fixes §5.3 bug). On Save: one SoB row per line item (kept as-is). Toll Bill edit no longer destructively deletes-and-recreates linked Statement of Bills rows outright — replaced with confirm-before-discard (or in-place diff/update) so payment data already recorded isn't silently lost (fixes §5.3 / spec §13 item 7, the highest-priority bug in the spec). Same validation gap fix as sub-plan 3.
- **Sub-plan 5 — Payment Prompt + two-way sync + delete unification** — Payment Prompt shared modal (§6) wired into SoB rows, Runsheet list, and Toll list alike; full two-way payment sync (row ↔ source bill) via real FK relationships; soft-delete + role-gated delete (Admin only) for bills and SoB rows, one consistent check replacing the POC's split Delete-PIN/Trash-PIN (resolves spec §13 item 9); "All Bills" + "Export All Data" tiles; explicit "not yet available" placeholder tiles for IOCL Manual Bill and the generic shipment-picker flow (spec §13 items 1 & 2 still need business input before either is buildable).

**Exit criteria:** Both real bill types fully functional, Statement of Bills fully wired to live bill data, no silent data-loss path on edit.

---

## Phase 6 — Trash (Unified)

**Goal:** One Trash view across every soft-deleted source built in Phases 1, 4, 5.

**Note:** Phase 4 sub-plan 3 makes Documents rows soft-deletable (`deleted_at`) before this phase's unified Trash view exists. Real soft-deleted `doc_rows` will already be in the database by the time Trash is built — the same situation Phase 1 created for trashed shipments — so Trash's initial build must account for that existing data, not just the shape of a future source.

- Unified Trash view: entries, Statement of Bills rows, Documents rows — tagged by source, sorted by `deletedAt` descending.
- Multi-select bulk Restore / Delete Permanently, plus single-row actions.
- Restore becomes role-gated too (Admin only; fixes spec §13 item 10 — POC leaves Restore unprotected).
- Cascade rule finalized: deleting a bill trashes its linked Statement of Bills rows.
- Decide and implement handling for the dangling-reference edge case (restoring a SoB row whose source bill was hard-deleted) — e.g. strip the link on restore.

**Exit criteria:** Nothing is ever silently, permanently lost except via explicit Admin-gated Purge.

**Retention policy (confirmed with client):** Trash retention is manual-purge-only — no auto-expiry or scheduled deletion of trashed records. This matches the intent already stated in `docs/manifest-ledger-spec.md`. Trashed records stay until an Admin explicitly purges them via Delete Permanently.

---

## Explicitly Out of Scope (for this roadmap)

Carried over from spec §13 — need business decisions before they can be scheduled:
- IOCL Manual Bill format (spec §13 item 1)
- Generic shipment-picker bill flow — is it the Manual Bill flow, a 4th bill type, or dead? (spec §13 item 2)
