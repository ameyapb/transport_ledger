# Cash Toll Received + computed Toll Short (client note #6, calculated half)

**Phase:** [Client Demo Feedback Phases](../plans/2026-08-13-client-demo-feedback-phases.md), item 4.1.

## Goal

Add a "Cash Toll Received" field to the Toll section of the entry form, and make "Toll Short" a computed, read-only value: `Cash Toll Applicable - Cash Toll Received`. Currently `toll_short` is a plain manually-entered numeric field with no relationship enforced to `cash_toll`.

## Pattern

Follow the existing `bill_amount` / `short_amount` pattern exactly:

- Postgres `generated always as (...) stored` column for the authoritative computed value.
- Excluded from `ShipmentFormInput` (never submitted by the client) and added to `ShipmentRow` instead.
- A pure client-side function in `bill-amount.ts` recomputes the same formula for a live in-dialog preview before save.
- `ComputedValueCard` renders the read-only preview in the form, matching Bill Amount / Short Amount in the Billing group.

## Data change (confirmed)

This app is pre-production with no real data to protect. Converting `toll_short` to a generated column recomputes it immediately for every existing row as `cash_toll - cash_toll_received`. Since `cash_toll_received` doesn't exist yet and `cash_toll` is nullable, this evaluates to `null` for all existing rows, replacing whatever value was previously stored. Confirmed acceptable — no backfill.

## Changes

### 1. Schema (`supabase/migrations/0001_phase1_shipments_and_config.sql`, edited in place)

- Add `cash_toll_received numeric(12,2)` as a plain column, next to `cash_toll`.
- Change `toll_short numeric(12,2)` to `toll_short numeric(12,2) generated always as (cash_toll - cash_toll_received) stored`.

### 2. Client-side preview (`src/lib/bill-amount.ts`)

Add:
```ts
export function computeTollShort(cashToll: number | null, cashTollReceived: number | null): number {
  return (cashToll ?? 0) - (cashTollReceived ?? 0);
}
```

### 3. Form types (`src/lib/actions/save-shipment.ts`)

- Remove `toll_short` from `ShipmentFormInput`.
- Add `cash_toll_received: number` to `ShipmentFormInput`.
- Add `toll_short: number` to `ShipmentRow` (alongside `bill_amount`, `short_amount`).

### 4. Hook (`src/hooks/use-entry-form.ts`)

- Compute `tollShortPreview = computeTollShort(values.cash_toll, values.cash_toll_received)`, returned alongside `billAmountPreview` / `shortAmountPreview`.
- In the toll-gating-off branch inside `setField` (`wasApplicable && !nowApplicable`), reset `next.cash_toll_received = 0` alongside the existing `next.cash_toll = 0`; remove the now-invalid `next.toll_short = 0` line (no longer a form field).

### 5. Toll form group (`src/components/entries/entry-form-group-toll.tsx`)

- Add a new `cash_toll_received` `CurrencyInputGroup` field, labeled "Cash Toll Received", gated by `isTollApplicable` exactly like the other 5 toll fields (same disabled/reset behavior).
- Replace the current editable `toll_short` `CurrencyInputGroup` with a read-only `ComputedValueCard` (label "Toll Short (auto)"), taking a new `tollShortPreview: number` prop from the hook.

### 6. Defaults (`src/lib/constants/entry-form-defaults.ts`)

- Add `cash_toll_received: 0`.
- Remove `toll_short: 0`.

### 7. Export / import

- `src/lib/constants/export-columns.ts`: add a `cash_toll_received` export column (label "Cash Toll Received"), positioned next to the existing `cash_toll` column.
- `src/lib/entries/import-dedup.ts`:
  - Move `toll_short` into `GENERATED_OR_NON_FORM_COLUMN_FIELDS` (alongside `bill_amount`, `short_amount`) — it's exported for visibility but no longer form-editable or importable.
  - Remove `toll_short` from `NUMERIC_FORM_FIELDS`; add `cash_toll_received`.

### Out of scope

- No rename of the "Toll Short" label beyond appending "(auto)" — the plan's aspirational "Cash Toll Short Received" rename wasn't requested here.
- `entries-table.tsx` doesn't currently show `toll_short` as a column; not adding it as part of this change.

## Testing

- `bill-amount.test.ts`: add cases for `computeTollShort` (normal values, null inputs, negative result when received exceeds applicable).
- `use-entry-form.test.ts`: `tollShortPreview` recalculates when either `cash_toll` or `cash_toll_received` changes; both reset to 0 when toll eligibility turns off.
- `entry-form-group-toll.test.tsx`: new Cash Toll Received input renders and is gated the same as the other toll fields; Toll Short renders as a read-only computed card, not an input.
- `save-shipment.test.ts`: `ShipmentFormInput` no longer accepts `toll_short`; saving persists `cash_toll_received`.
- `export-columns.test.ts` / `import-dedup.test.ts`: column list and importable-fields set updated to match.
