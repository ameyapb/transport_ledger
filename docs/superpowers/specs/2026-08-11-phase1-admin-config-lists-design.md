# Phase 1 Sub-plan 4: Admin-Editable Config Lists — Design

**Date:** 2026-08-11
**Roadmap reference:** [implementation-roadmap.md](../../implementation-roadmap.md), Phase 1, sub-plan 4 (resolves spec §13 items 3 & 5).

## Goal

Replace the last hardcoded-in-spirit config surfaces with an admin-managed UI: toll-eligible locations, toll-eligible tenders, products, and loading party names all become addable/removable from a dedicated Settings page, instead of only being seedable via migration. Also resolves the spec's open question on the Product field (§4.A.3 note 5) by locking it to the managed list, matching how Loading Party Name already works.

## Current state (confirmed by reading the code)

- All 4 config tables already exist in `supabase/migrations/0001_phase1_shipments_and_config.sql`: `toll_eligible_locations`, `toll_eligible_tenders`, `products`, `loading_party_names` — each with `id`, `value`, `deleted_at`, `created_at` (`loading_party_names` additionally has `is_custom boolean`). RLS is `allow all` on each (matches the rest of the schema pre-Phase-6 auth).
- `src/lib/supabase/queries/config-lists.ts` exposes read-only `getTollEligibleLocations()` / `getTollEligibleTenders()` / `getProducts()` / `getLoadingPartyNames()`, each returning `string[]` of active (`deleted_at is null`) values. These stay as-is — still used by the entry form.
- `loading_party_name` in the entry form is already a locked `Select` populated from `getLoadingPartyNames()`, with an inline "Other Party" text input that calls `saveCustomLoadingParty()` (PIN-free) and adds the value with `is_custom: true`.
- `product` in the entry form is currently `AutocompleteField` — free text with suggestions from `getProducts()`, not constrained.
- `toll_eligible_locations` / `toll_eligible_tenders` are consumed only server-side, in the toll-applicability check — never rendered as a dropdown anywhere in the entry form.
- Soft-delete + PIN convention (from `deleteShipment`): PIN checked with `pin !== process.env.DELETE_PIN`, sets `deleted_at`, logs `console.log(JSON.stringify({...}))` on success. Delete PIN prompt in the UI is a plain `window.prompt("Enter delete PIN")`, not a dedicated dialog component.
- No `Tabs` shadcn primitive exists yet in `src/components/ui/`.

## Scope

1. New `/settings` route: 4 tabs (Toll-Eligible Locations, Toll-Eligible Tenders, Products, Loading Party Names), each showing that list's active values with an inline add form and a per-row PIN-gated soft-delete. Add + soft-delete only — no rename/edit-in-place (a mistyped value is deleted and re-added).
2. Reached via a small settings icon in the shell header (not a 6th nav item) — the 5-item `NAV_ITEMS` bar is untouched.
3. Product field in the entry form converts from `AutocompleteField` (free text) to the same locked-`Select`-plus-"Other" pattern as Loading Party Name, sourced from `products`.
4. Toll-eligible locations/tenders remain invisible in the entry form (still only used by the server-side eligibility check) — this sub-plan only adds admin management of those two lists, no entry-form change beyond Product.

## Data layer

No migration changes — all 4 tables and their columns already exist.

Two new generic, table-parameterized Server Actions in `src/lib/actions/config-list.ts`, replacing what would otherwise be 8 near-identical functions:

- `addConfigValue(table: ConfigListTable, value: string, pin: string)` — checks `pin !== process.env.DELETE_PIN`, trims/validates non-blank, inserts `{value}`, returns `{success: true} | {success: false, error}`. This is the **admin** add path (Settings page), distinct from and unrelated to the existing PIN-free `saveCustomLoadingParty` inline-add used mid-data-entry in the form.
- `deleteConfigValue(table: ConfigListTable, id: string, pin: string)` — same PIN check, sets `deleted_at`, logs the action (mirrors `deleteShipment`).
- `ConfigListTable` is a union type of the 4 table-name constants already in `src/lib/constants/shipment.ts` (`TOLL_ELIGIBLE_LOCATIONS_TABLE`, `TOLL_ELIGIBLE_TENDERS_TABLE`, `PRODUCTS_TABLE`, `LOADING_PARTY_NAMES_TABLE`) — no new magic strings.

New read helper `getConfigListWithIds(table)` in `config-lists.ts`, returning `{id, value}[]` (existing `value[]`-only getters are untouched, still used by the entry form's dropdowns).

**Entry-form inline "Other" add** (Product's new inline-add + the existing Loading Party inline-add) gets generalized: `saveCustomLoadingParty` becomes `saveCustomConfigValue(table, value, options?: {isCustom?: boolean})` in a renamed `src/lib/actions/save-custom-config-value.ts`, called by both fields. `is_custom` is `loading_party_names`-only (the column doesn't exist on `products`); the generic action only sets it when `options.isCustom` is passed, so the Product call site simply omits it. This stays PIN-free, per your explicit call to keep the entry-form convenience path unchanged.

## UI layer

- `src/app/(shell)/settings/page.tsx` — Server Component, fetches all 4 lists via `getConfigListWithIds`, passes to client component.
- `src/components/settings/settings-page-client.tsx` — shadcn `Tabs` (new primitive, scaffolded via CLI — same category of addition as the other shadcn primitives already brought in during sub-plan 1, not a new external dependency), one `TabsContent` per list.
- `src/components/settings/config-list-editor.tsx` — one component, reused 4x with `{label, table, initialValues}` props: renders the value rows (with a `window.prompt`-based delete matching the existing entries-table convention), plus an add-value input + button that also PIN-prompts before calling `addConfigValue`.
- Header gets a small settings link/icon (lucide `Settings` icon — already available via the existing shadcn/lucide setup, not a new dependency) in `src/app/(shell)/layout.tsx`, outside the `NAV_ITEMS` map, linking to `/settings`.
- `src/components/entries/entry-form-group-route-product.tsx` — Product field's `AutocompleteField` replaced by a new shared `src/components/entries/locked-list-field.tsx` (Select + inline "Other" text input + Save button, calling `saveCustomConfigValue`), extracted from the current inline Loading Party markup since it's now needed by two fields — the DRY trigger point per CLAUDE.md.

## Testing

Every new/changed module gets a colocated test, per existing convention (no `__tests__` dir): `config-list.test.ts` (add/delete, both tables, PIN pass/fail), `config-lists.test.ts` extended for `getConfigListWithIds`, `save-custom-config-value.test.ts` (replacing `save-loading-party.test.ts`), `config-list-editor.test.tsx`, `locked-list-field.test.tsx`, `entry-form-group-route-product.test.tsx` updated for the new Product field shape. Full `npm test` must pass.

## Out of scope

- Rename/edit-in-place for existing values (explicitly deferred — add+delete only, per your answer).
- Surfacing toll-eligible locations/tenders as entry-form dropdowns.
- Any change to the 5-item nav structure.
- Historical data migration (separate, still-blocked sub-plan per the roadmap's "Next up" list).

## Cleanup (separate from this feature, done alongside)

The 3 completed Phase 1 sub-plan documents (`2026-08-10-phase1-entry-form-nav-shell.md`, `2026-08-11-phase1-entries-table-filter-bar.md`, `2026-08-11-phase1-export-print-import.md`) are deleted from `docs/superpowers/plans/` — they're untracked in git, fully superseded by the roadmap's own "Status" paragraph summarizing what shipped in each, and kept no unique information worth archiving.
