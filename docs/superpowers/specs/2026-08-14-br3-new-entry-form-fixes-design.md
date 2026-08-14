# BR-3: New Entry Form Fixes — Design

Date: 2026-08-14
Source: [docs/bug_reports/Dagdu Sheth App - New Entry Form - Bug and Feature Requests bug 2.md](../../bug_reports/Dagdu%20Sheth%20App%20-%20New%20Entry%20Form%20-%20Bug%20and%20Feature%20Requests%20bug%202.md)

## Context

The New Entry form (`src/components/entries/entry-form-dialog.tsx`) is a custom
`useState`-based form (no react-hook-form/zod). Values map 1:1 to `shipments`
table columns via the hand-maintained `ShipmentFormInput` type in
[src/lib/actions/save-shipment.ts](../../../src/lib/actions/save-shipment.ts).
The DB schema lives in a single master migration,
`supabase/migrations/0001_phase1_shipments_and_config.sql`, edited in place
per the pre-production migration policy in CLAUDE.md.

This spec covers five requested changes from BR-3. Item 2 (save validation)
was investigated and found not to be a bug — documented below and out of
scope for code changes.

## 1. Move "Challan Status" to Shipment & Vehicle section

Move the field block (currently `src/components/entries/entry-form-group-toll.tsx`,
first field in Toll) into `src/components/entries/entry-form-group-shipment-vehicle.tsx`,
after the existing identifier/driver fields.

The field currently disables when `!isTollApplicable` (i.e. `toll_status ===
NOT_APPLICABLE_LABEL`). Once relocated outside the Toll section, Challan
Status is no longer conceptually toll-gated, so it becomes always-enabled.
`entry-form-group-toll.tsx` drops the `isTollApplicable`-driven disable prop
for this field along with the field itself; `entry-form-group-shipment-vehicle.tsx`
does not need the toll-applicable flag since the field is unconditionally
enabled there.

No type, default, or DB changes — pure UI relocation.

## 2. Save validation error — verified, no fix needed

`checkMinimumIdentification` in `src/lib/entry-validation.ts` correctly uses
`.some(v => v.trim().length > 0)` across vehicle_no/shipment_no/lr_no, and is
invoked identically client-side (`entry-form-dialog.tsx`) and server-side
(`save-shipment.ts`). No bug found. If the error resurfaces with a field
genuinely filled in, it needs a concrete repro (which field, exact steps) to
investigate further — closing this item as-is per user confirmation.

## 3. Remove default-0 on entry fields (full nullable-through-the-stack)

Applies to: `vehicle_qnt`, `rtkm`, `rate`, `short_qty`, `shortage_rate`,
`toll_amount`, `cash_toll`, `cash_toll_received`, `payment_recd`.

**Type changes** — `ShipmentFormInput` (and therefore `ShipmentRow`) widens
these 9 fields from `number` to `number | null`.

**Defaults** — `buildDefaultEntryFormValues` in
`src/lib/constants/entry-form-defaults.ts` sets these 9 fields to `null`
instead of `0`.

**Inputs** — `CurrencyInputGroup` and `UnitInputGroup`
(`src/components/entries/currency-input-group.tsx`) and the plain
`short_qty` `Input` in `entry-form-group-billing.tsx` change to:
- accept `value: number | null`
- render `value={value ?? ""}` so the field is visually blank
- add `placeholder="0"` (grayed hint text, not a stored value)
- parse `onChange` as `event.target.value === "" ? null : Number(event.target.value)`

**Compute functions** — `computeBillAmount`, `computeShortAmount`,
`computeTollShort` in `src/lib/bill-amount.ts` already accept
`number | null` params and internally coalesce via `?? 0`. No change needed.

**Derived-state logic in `use-entry-form.ts`**:
- `withPaymentRecdAutoFill` compares/sets `payment_recd`; the suggested-value
  computation already flows through the `?? 0`-safe compute functions, so it
  naturally produces `0` (not `null`) as the suggested value — matches
  existing behavior when the user hasn't touched the field yet.
- The toll-not-applicable reset block (`key === "toll_status" && value ===
  NOT_APPLICABLE_LABEL`) currently resets `toll_amount`, `cash_toll`,
  `cash_toll_received` to `0`. Changes to reset to `null` instead, consistent
  with "blank means not entered."

**Generated DB columns** — `bill_amount`, `short_amount`, `toll_short` are
`generated always as (...) stored` columns using plain SQL arithmetic.
Postgres arithmetic on a `null` operand yields `null`, which would make these
computed displays blank instead of showing `₹0.00` before inputs are filled,
a regression in the computed-field UX. The master migration's generated
column expressions are updated to wrap operands in `coalesce(x, 0)`:
```sql
bill_amount numeric(12,2) generated always as (
  case
    when coalesce(rtkm, 0) > 0 then coalesce(vehicle_qnt, 0) * coalesce(rate, 0) * rtkm
    else coalesce(vehicle_qnt, 0) * coalesce(rate, 0)
  end
) stored,
...
short_amount numeric(12,2) generated always as (coalesce(short_qty, 0) * coalesce(shortage_rate, 0)) stored,
...
toll_short numeric(12,2) generated always as (coalesce(cash_toll, 0) - coalesce(cash_toll_received, 0)) stored,
```
Only the *input* fields go truly blank/null; computed/auto fields keep
showing 0 until their inputs are filled, matching current UX for those
read-only displays.

**Other consumers to audit and update during implementation**:
`src/lib/entries/import-dedup.ts`, `build-export-rows.ts`,
`shipment-csv.ts`, `shipment-json.ts`, `import-template.ts`,
`entry-view-content.tsx`, `entries-table.tsx`, and the dashboard aggregation
helpers under `src/lib/dashboard/` — anywhere one of these 9 fields is read,
summed, or displayed needs a `?? 0` guard (for arithmetic/display) or
correct null passthrough (for CSV round-tripping), consistent with how
`bill-amount.ts` already handles nullability.

## 4. New Toll field: "Toll Amount Received from Company"

- New column on `shipments`: `toll_amount_received_from_company numeric(12,2)`,
  nullable, no default — added to the master migration file in place.
- Added to `ShipmentFormInput` / `ShipmentRow` as `number | null`.
- New default: `toll_amount_received_from_company: null` in
  `buildDefaultEntryFormValues`.
- New form field in `entry-form-group-toll.tsx`, placed after "Cash Toll
  Received" and before the computed "Toll Short" card, using
  `CurrencyInputGroup` with the same blank/placeholder-0 treatment as the
  other nullable money fields.
- Included in the toll-not-applicable reset block (resets to `null` when
  `toll_status` becomes "Not Applicable"), matching sibling toll fields.
- Added to CSV export column list (`export-columns.ts`), import template
  (`import-template.ts`), and dedup mapping (`import-dedup.ts`) for
  consistency with existing toll fields.
- Does **not** feed into any generated/computed column or the Trip Summary
  Toll Amount total (confirmed with user) — pure data capture, tracked like
  `cash_toll_received` is today but excluded from the point-5 total.

## 5. Fix Trip Summary "Toll Amount" calculation

Currently `entry-form-dialog.tsx` (~line 441-446) displays
`formatCurrency(values.toll_amount)` alone. Per spec this should be Fastag
Toll Amount + Cash Toll Received.

Add a derived value in `use-entry-form.ts`, alongside the existing
`tollShortPreview`:
```ts
const tollAmountTotalPreview = (values.toll_amount ?? 0) + (values.cash_toll_received ?? 0);
```
returned from the hook and passed into the Trip Summary panel, replacing the
direct `values.toll_amount` read. This matches the existing pattern where
computed/derived values are calculated once in the hook rather than inlined
in JSX.

## Testing

Per CLAUDE.md, every touched module gets corresponding test coverage in the
same change:
- `entry-form-defaults.test.ts` (or equivalent) — defaults are `null`, not `0`.
- `use-entry-form.test.ts` — toll-not-applicable reset sets `null`; new
  `tollAmountTotalPreview` derivation; new field's reset behavior.
- `bill-amount.test.ts` — already covers `null` inputs; add case for
  `toll_amount_received_from_company` if a compute function ever touches it
  (currently none does).
- `entry-form-group-toll.test.tsx` — Challan Status field no longer rendered
  here; new "Toll Amount Received from Company" field renders and updates
  state; blank/placeholder-0 behavior for existing toll money fields.
- `entry-form-group-shipment-vehicle.test.tsx` — Challan Status now renders
  here, always enabled.
- `save-shipment.test.ts` — nullable fields round-trip correctly through
  create/update.
- CSV/import/dedup tests (`shipment-csv.test.ts`, `shipment-json.test.ts`,
  `import-dedup.test.ts`, `build-export-rows.test.ts`) — new column
  round-trips; nullable fields export/import as blank, not `0`.
- `entries-table.test.tsx`, `entry-view-content.tsx` tests — nullable field
  display (likely already showing formatted currency via a shared helper
  that needs a null-safe check).
- Migration: manual verification via `mcp__supabase__apply_migration` or
  local Supabase that generated columns still compute correctly with mixed
  null/non-null inputs.

Full suite run required before considering the change complete, per
CLAUDE.md.
