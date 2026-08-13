# Trip Amount Received — Auto-calculate + Rename Design

**Client note:** #6, calculated half. **Plan item:** [4.2](../plans/2026-08-13-client-demo-feedback-phases.md).

## Background

Bill Amount and Short Amount are already hard-locked, server-computed fields (`bill-amount.ts`, rendered via `ComputedValueCard`). The client asked for a similar auto-calculation on Payment Amount Received, but flagged this as ambiguous: unlike Bill Amount, this field represents money the business actually collected, which can legitimately diverge from the formula (partial payments, disputes, short pay, etc.). Confirmed with the app owner directly (client unavailable) since this is a real design fork the plan explicitly called out for confirmation before implementing.

## Decisions (confirmed with app owner)

1. **Auto-suggested, not hard-locked.** The field stays a real, editable, submitted DB column (`payment_recd`) — not converted to a generated column or read-only `ComputedValueCard`.
2. **Auto-fill only while untouched.** The field auto-fills with `Bill Amount − Short Amount` as those recompute, until the user edits it directly — at which point it freezes and is never auto-overwritten again for the rest of that dialog session. This mirrors the existing `rtkm` auto-fetch pattern in [use-entry-form.ts](../../../src/hooks/use-entry-form.ts) (`if (values.rtkm) return`, new-entry-only).
3. **Existing entries start touched.** Opening an existing saved entry for edit treats its saved `payment_recd` (including `0`) as already touched — it is never silently recalculated, consistent with CLAUDE.md's rule against corrupting computed/read-only-adjacent fields.
4. **Show a suggested-value hint.** A small muted caption near the field shows the current `Bill Amount − Short Amount` value, so the user can compare their manual entry against the formula at a glance — reusing the font-mono formula-line style already used above Bill Amount in `entry-form-group-billing.tsx`.

## Rename

Label text only, no behavior beyond the above:

| File | Current | New |
|---|---|---|
| `entry-form-group-payment.tsx` | Payment Amount Received | Trip Amount Received |
| `export-columns.ts` | Payment Recd | Trip Amount Received |

(This completes the label-rename set started in Phase 2.4, which explicitly deferred this one field.)

## Implementation shape

- `useEntryForm` ([use-entry-form.ts](../../../src/hooks/use-entry-form.ts)) gains a `paymentRecdTouched` boolean, seeded `true` when `initialValues !== null` (editing), `false` for a new entry.
- `setField` sets `paymentRecdTouched = true` whenever `key === "payment_recd"`.
- While untouched, `payment_recd` recomputes as `billAmountPreview - shortAmountPreview` whenever those two preview values change (same values already computed today via `computeBillAmount` / `computeShortAmount`).
- `EntryFormGroupPayment` keeps `payment_recd` as an editable `CurrencyInputGroup`; adds a muted caption showing the live suggested value (`Bill Amount − Short Amount`), always visible regardless of touched state.
- No schema change, no migration — `payment_recd` is already `numeric`, already in `ShipmentFormInput` and `ShipmentRow`.

## Testing

- `use-entry-form.test.ts`: new entry auto-fills `payment_recd` as Bill/Short Amount change; a manual edit (including setting it to the same value or to `0`) freezes it against further recalculation; opening an existing entry never auto-recalculates even before any interaction.
- `entry-form-group-payment.test.tsx`: label renders as "Trip Amount Received"; suggested-value caption renders and reflects `billAmountPreview - shortAmountPreview`.
- `export-columns.test.ts`: label list updated.

## Out of scope

- No change to `bill-amount.ts` computation formulas themselves.
- No change to how Bill Amount / Short Amount / Toll Short are computed or displayed.
- No backend/generated-column change — `payment_recd` remains a plain writable column.
