# Manual toll applicable/not-applicable status (client note #8)

**Phase:** [Client Demo Feedback Phases](../plans/2026-08-13-client-demo-feedback-phases.md), item 4.3.

## Goal

Replace the automatic route/tender-derived toll gating (`isTollApplicable()`) with manual control: the user decides whether toll fields apply to a trip, instead of the system deriving it from `loaded_from`/`loading_party_name` against admin-managed eligibility lists.

## Decision (confirmed with app owner)

- Reuse the existing `toll_status` field (Claimed / Not Claimed / Not Applicable, added in item 2.3) as the gating control, instead of adding a new field.
- Gating rule: `toll_status === "Not Applicable"` disables and clears the other 5 toll fields (Challan Status, Fastag Toll Amount, Toll Payment Status, Cash Toll Applicable, Cash Toll Received). Any other value (`"Claimed"`, `"Not Claimed"`, or blank) leaves them enabled. `toll_status` itself is never disabled by this rule — it's always selectable.
- New entries default `toll_status` to `"Not Applicable"` (fields start disabled; user opts in).
- The eligible-locations/eligible-tenders lists are dropped entirely, not kept as a suggestion — no automatic gating or auto-suggestion in any form.
- The admin Settings tab for these two lists ("Toll-Eligible Locations" / "Toll-Eligible Tenders") is removed entirely, along with their DB tables. Confirmed pre-production, no real data to protect.

## Changes

### 1. Hook (`src/hooks/use-entry-form.ts`)

- Remove `isTollApplicable` import and the `eligibleLocations`/`eligibleTenders` hook options.
- Replace `isTollApplicableNow` (computed via `isTollApplicable()`) with a derived value: `values.toll_status !== NOT_APPLICABLE_LABEL`.
- In `setField`, replace the `loaded_from`/`loading_party_name`-triggered reset branch with one triggered by a direct `toll_status` change:
  - On `key === "toll_status"`: if the new value is `NOT_APPLICABLE_LABEL`, zero/clear `challan_status`, `toll_amount`, `toll_payment_status`, `cash_toll`, `cash_toll_received` (same fields as today). No clearing needed on the reverse transition (leaving "Not Applicable") since those fields already sit at their zero/blank defaults from the prior transition.
- `paymentStatusOptions` conditional (4th "Toll Reimbursement Pending" option) keys off the same derived `isTollApplicableNow`, unchanged in shape.

### 2. Dialog (`src/components/entries/entry-form-dialog.tsx`)

- Remove `eligibleLocations`/`eligibleTenders` from the `EntryFormLookups` type and from the `useEntryForm(...)` call site.
- No other change — `isTollApplicableNow` is still passed to `EntryFormGroupToll` and used for the toll payment status badge, same as today.

### 3. Toll form group (`src/components/entries/entry-form-group-toll.tsx`)

- **Required fix:** today the `toll_status` `Select`/`SelectTrigger` is itself wrapped in `disabled={!isTollApplicable}` (lines 53/55), same as the other 5 fields. Under manual gating this is a deadlock — once set to "Not Applicable", the field would disable itself with no way to change it back. Remove `disabled={!isTollApplicable}` from the `toll_status` `Select` and its `SelectTrigger` so it's always interactive; the other 5 fields keep their existing `disabled={!isTollApplicable}` wiring unchanged.

### 4. Section completion (`src/lib/entry-form-sections.ts`)

- No signature change needed — `getSectionCompletionState` already takes `isTollApplicable: boolean` as a parameter; the caller now derives it from `toll_status` instead of the removed helper. Logic inside (`toll: !isTollApplicable || values.challan_status.trim().length > 0`) is unchanged.

### 5. Removed entirely

- `src/lib/toll-eligibility.ts` and `src/lib/toll-eligibility.test.ts`.
- `getTollEligibleLocations()` / `getTollEligibleTenders()` from `src/lib/supabase/queries/config-lists.ts` (and their tests).
- `eligibleLocations` / `eligibleTenders` from `EntryFormLookupsResult` (`entry-form-lookups.ts`) and the corresponding `Promise.all` entries.
- `TOLL_ELIGIBLE_LOCATIONS_TABLE` / `TOLL_ELIGIBLE_TENDERS_TABLE` tab from `settings-page-client.tsx` (`vocabularies` array entries, props, and the `SettingsPageClientProps` type), and the corresponding data-fetch in the Settings server page (`src/app/(shell)/settings/page.tsx`).
- `TOLL_ELIGIBLE_LOCATIONS_TABLE` / `TOLL_ELIGIBLE_TENDERS_TABLE` constants from `src/lib/constants/shipment.ts` (and `ConfigListTable` union / `CONFIG_LIST_TABLES` entries).
- `toll_eligible_locations` / `toll_eligible_tenders` tables, RLS policies, and seed rows from `supabase/migrations/0001_phase1_shipments_and_config.sql` (edited in place, per this repo's pre-production single-migration-file convention).

### 6. Defaults (`src/lib/constants/entry-form-defaults.ts`)

- Currently `toll_status: ""` (blank) in the base defaults object. Change to `toll_status: NOT_APPLICABLE_LABEL` so new entries start with toll fields disabled per the confirmed default.

## Out of scope

- Item 4.4 (removing "Toll Reimbursement Pending" from Trip Payment Status) — separate, unconfirmed, not touched here. The 4th payment-status option continues to exist, now gated by manual `toll_status` instead of automatic eligibility.
- No handling for legacy/blank `toll_status` on existing rows beyond what item 2.3 already established (unselected dropdown, no crash) — confirmed not a concern pre-production.

## Testing

- `use-entry-form.test.ts`: `isTollApplicableNow` derives from `toll_status` instead of route/tender; selecting "Not Applicable" clears the 5 dependent fields; selecting "Claimed"/"Not Claimed" leaves fields enabled without clearing; `paymentStatusOptions` 4th option follows the same derived flag; new-entry default is `toll_status = "Not Applicable"`.
- `entry-form-sections.test.ts`: toll section completion still keys off the passed-in `isTollApplicable` boolean, now sourced differently upstream — no test change expected if the parameter contract is unchanged, but add a case confirming completion works when toll is manually set to "Claimed"/"Not Claimed".
- `entry-form-group-toll.test.tsx`: the 5 dependent fields disable/enable based on `isTollApplicable` prop as before; `toll_status` `Select` itself remains interactive regardless of that prop.
- `entry-form-dialog.test.tsx`: remove any assertions/mocks referencing `eligibleLocations`/`eligibleTenders`.
- `config-lists.test.ts`, `entry-form-lookups.test.ts`: remove cases for the deleted queries/lookups.
- `settings-page-client.test.tsx`: remove the "Toll-Eligible Locations"/"Toll-Eligible Tenders" tab assertions.
- Full suite must stay green; `tsc --noEmit` and production build both clean.
