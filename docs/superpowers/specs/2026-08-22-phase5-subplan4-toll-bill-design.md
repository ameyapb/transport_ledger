# Phase 5 Sub-plan 4 — IOCL Toll Bill: Design

**Status:** Approved, not yet implemented.

## Why this doc exists

[implementation-roadmap.md](../../implementation-roadmap.md#phase-5--generate-bill-tab--statement-of-bills) scopes Phase 5 sub-plan 4 as "full form, list, print view" for the IOCL Toll Bill, plus two bug fixes: Place of Supply wired to the wrong shared list (spec §5.3), and Toll Bill edit no longer destructively deleting-and-recreating linked Statement of Bills rows (spec §5.3 / §13 item 7 — the single highest-priority bug in the whole spec). Per CLAUDE.md's phase-sizing rule this is too large for one session, so this doc records the split into sub-phases, mirroring how Phase 5 sub-plan 3 (Runsheet Bill) was split.

Schema already exists (Phase 5 sub-plan 1): `toll_bills`, `bill_option_pools`, `statement_of_bills` — see `supabase/migrations/0001_phase1_shipments_and_config.sql` lines 439-469. `bill_option_pools` and the shared `OptionPoolSelect` component (Phase 5 sub-plan 3A-ii, `src/components/shared/option-pool-select.tsx`) already exist and are reused as-is — no schema or shared-component changes needed for this sub-plan.

## Relevant spec sections

- §5.1 — Generate Bill landing (5-tile picker); the Toll Bill tile currently renders disabled/"Coming soon" in `src/app/(shell)/generate-bill/page.tsx` and needs to become a live link.
- §5.3 — IOCL Toll Bill (full field table, known bugs, print/view layout, list-level CSV export).
- §4.B — Statement of Bills row cardinality note: Toll Bill creates **one SoB row per line item**, unlike Runsheet's one aggregate row per bill. This is kept as-is per the roadmap ("On Save: one SoB row per line item (kept as-is)").
- §6 — Payment Prompt (shared modal, already built and reused by Runsheet Bill).
- §9.4 — Toll Bill record shape (informational; real schema already diverges intentionally, e.g. real `date` columns).
- §10.1, §10.9, §10.10 — no Bill Amount formula here (not shipment-derived); amount-in-words (already built, reused as-is); "Save for Future" vs "Use Once Only" (already built via `OptionPoolSelect`, reused as-is).
- §12 — amount-in-words known bugs — already fixed at the source in `src/lib/amount-in-words.ts` (Phase 5 sub-plan 3A-i), nothing to redo here.
- §13 item 7 — Toll Bill edit silently discards old payment records. **Highest-priority bug in the spec.** Resolved by this sub-plan's diff-based sync (see below), not deferred to Phase 5 sub-plan 5.
- §13 item 13 — Toll Bill's "Place of Supply" field wired to the wrong shared list (site-address pool instead of place-of-supply pool). Fixed by using `OptionPoolSelect poolType="place_of_supply"` correctly, the same way Runsheet Bill already does it.

## Key differences from Runsheet Bill (confirmed already correct in schema/shared code)

- No auto-description logic — line items are structured trip data (Challan No, Tanker No, Date, From, Destination, LR No, Quantity, Toll Amount), not a free-text description line. No "auto-description protection" bug equivalent exists here.
- Default HSN/SAC is the fixed constant `9965` (already the column default in the schema), not derived from a selected site.
- Line item columns (9, `Sr.No` auto): Challan No, Tanker No, Date, From, Destination, LR No, Quantity, Toll Amount — vs. Runsheet's 3 (Sr.No, Description, Amount).
- Total = Σ line item Toll Amounts.
- List view has its own **CSV export** button (list-level, separate from the per-bill print/export) — spec §5.3, not present on Runsheet Bill's list.
- **On Save**: creates **one Statement of Bills row per line item**, not one per bill. `product` hardcoded to `"TOLL"`, `payment_details` auto-set to `"Challan {challanNo}"` (or `"Challan "` with trailing space if Challan No. blank on that line) per spec §5.3.
- **On Update (edit)**: replaces the POC's delete-and-recreate with an id-based diff/sync (see below) — this is the core new logic this sub-plan adds that Runsheet Bill's single-row update didn't need.
- Same "no validation before save" gap fix as Runsheet Bill (§5.2/§5.3): minimum required-field validation (Bill No. or IOCL-equivalent identifier, Supplier Name, at least one line item with a non-blank identifying field and non-zero Toll Amount), enforced client- and server-side.

## Diff-based SoB sync on Toll Bill edit (resolves §13 item 7)

Each line item is assigned a stable client-side `id` the moment it's created (persisted as part of the `toll_bills.line_items` jsonb, same as Runsheet's `id`/`srNo` shape). Each `statement_of_bills` row created from a Toll Bill line item stores that line item's `id` in a new `source_line_item_id` text column (nullable, only meaningful when `linked_bill_type = 'toll'`), alongside the existing `linked_bill_id`/`linked_bill_type`.

On `updateTollBill`:
1. Load the bill's current linked `statement_of_bills` rows (`linked_bill_id = id`, `deleted_at is null`), keyed by `source_line_item_id`.
2. For each line item still present in the submitted form (matched by `id`):
   - If a linked SoB row with that `source_line_item_id` exists: **update in place** — snapshot fields only (`tanker_no`, `from_location`, `to_location`, `lr_runsheet_no`, `loading_date`, `loaded_qty`, `bill_value`, `payment_details` auto-text, etc.), never touching `payment_status`/`amt_received`/hand-edited `payment_details` overrides (same non-negotiable rule as Runsheet's snapshot-only update).
   - If no linked row exists for that `id` (a newly added line item): **insert** a new SoB row, linked via `linked_bill_id` + `source_line_item_id`.
3. For each previously-linked SoB row whose `source_line_item_id` is **not** among the submitted line items' ids (a removed line item): **soft-delete** it (`deleted_at` set) — never a hard delete. This is the fix: the row is recoverable via Trash and nothing about payment data already recorded against it is destroyed by mere removal from the form.
4. No confirmation dialog blocks Save — safety comes from the mechanism itself (kept rows never lose payment data, removed rows are soft- not hard-deleted), not from an interrupt step. Decided with the user over the alternative "confirm-before-discard dialog" design; diff-by-id was preferred because it eliminates the data-loss risk structurally rather than just warning about it.

This requires one schema change: `alter table statement_of_bills add column source_line_item_id text;` plus a partial index `(linked_bill_id, source_line_item_id) where linked_bill_id is not null and source_line_item_id is not null` to make the per-line-item lookup on edit efficient. Added to the single pre-production master migration file per the project's migration policy (edited in place, not a new migration file).

On `saveTollBill` (create path): inserts the `toll_bills` row, then inserts one `statement_of_bills` row per line item as described in §5.3 above, each carrying `source_line_item_id` from the start.

## Sub-phase split

Mirrors Runsheet Bill's 3A/3B split (data+form, then list/print/payment/delete), further split for phase-sizing:

### Sub-phase 4A-i — Constants + shared column/validation/diff-sync helpers (pure logic)
- `src/lib/constants/toll-bill.ts` — field labels, defaults (HSN/SAC constant `9965`, Reverse Charge default `YES`, GSTIN-NA default `Not Applicable`), validation error message constants, action log label constants.
- `src/lib/toll-bill-shared.ts` — `validateTollBillInput`, `buildTollBillColumns` (camelCase input -> snake_case columns + computed `total_amount`/`amount_in_words`, mirroring `runsheet-bill-shared.ts`), and `buildTollBillLineItemPaymentDetails(challanNo)` (the `"Challan {challanNo}"` / `"Challan "` auto-text rule).
- `src/lib/toll-bill/diff-toll-bill-line-items.ts` — pure function `diffTollBillLineItems(previousLineItemIds, currentLineItems)` returning `{ toInsert, toUpdate, toRemoveIds }`, the core of the §13 item 7 fix, unit-tested in isolation from any Supabase call.
- Migration edit: add `source_line_item_id` column + partial index to `statement_of_bills` in the master migration file, applied to the live Supabase project.

### Sub-phase 4A-ii — Line items subcomponent + form + save/update actions + routes
- `src/components/generate-bill/toll-bill-line-items.tsx` — 9-column repeatable table (mirrors `runsheet-bill-line-items.tsx`'s shape, no auto-description wiring needed).
- `src/components/generate-bill/toll-bill-form.tsx` — full form per spec §5.3 field table, `OptionPoolSelect` used correctly for Place of Supply this time (`poolType="place_of_supply"`, fixing §13 item 13 at the source since Toll Bill's form is built fresh here, not copy-pasted with the bug intact).
- `src/lib/actions/save-toll-bill.ts` — create path, Admin+User gated, one SoB row per line item.
- `src/lib/actions/update-toll-bill.ts` — edit path, Admin+User gated, runs the diff-sync from 4A-i against the live `statement_of_bills` table.
- Routes: `src/app/(shell)/generate-bill/toll-bill/new/page.tsx`, `src/app/(shell)/generate-bill/toll-bill/[id]/edit/page.tsx`.
- `/generate-bill` landing page: IOCL Toll Bill tile switched from disabled placeholder to a live link (`src/app/(shell)/generate-bill/page.tsx`, `src/lib/constants/generate-bill.ts` already has the title constant).

**Out of scope for 4A:** list view, print/invoice view, Payment Prompt wiring, delete, Excel/CSV export. A saved bill is reachable only by direct route/known id during 4A, same pattern as Runsheet Bill's 3A.

### Sub-phase 4B-i — Read layer + list view (Edit-link only)
- `src/lib/supabase/queries/toll-bills.ts` — `getActiveTollBills()` list query (mirrors `runsheet-bills.ts`).
- `src/lib/supabase/queries/toll-bill-by-id.ts` — `getTollBillById()` (mirrors `runsheet-bill-by-id.ts`).
- `src/components/generate-bill/toll-bill-list-table.tsx` — table: Bill No., Date, Supplier, Site, Period, Total Amount, Payment Status, row actions. Payment Status column shows the bill's actual current status (spec §5.3 already-correct behavior, not the SoB row's placeholder-reset quirk).
- `src/components/generate-bill/toll-bill-list-section.tsx` — client boundary triggering `router.refresh()`, mirrors `runsheet-bill-list-section.tsx`.
- `src/app/(shell)/generate-bill/toll-bill/page.tsx` — list route, landing tile retargeted to it.

### Sub-phase 4B-ii — Payment Prompt wiring
- `src/lib/actions/update-toll-bill-payment.ts` — mirrors `update-runsheet-bill-payment.ts` exactly: updates the bill's own `payment_status`/`amt_received`/`payment_details`, cascades the same payload to **all** its linked `statement_of_bills` rows (plural — Toll Bill has one SoB row per line item, unlike Runsheet's single row) via `linked_bill_id`. A failed cascade is logged but non-fatal.
- `src/components/generate-bill/toll-bill-update-payment-control.tsx` — mirrors `runsheet-bill-update-payment-control.tsx`, reuses the existing `PaymentPromptDialog`.

### Sub-phase 4B-iii — Admin-only delete
- `src/lib/actions/delete-toll-bill.ts` — mirrors `delete-runsheet-bill.ts`: Admin-only soft-delete of the bill, cascades soft-delete to **all** linked `statement_of_bills` rows.
- `src/components/generate-bill/toll-bill-delete-button.tsx` — mirrors `runsheet-bill-delete-button.tsx`, reuses `ConfirmDeleteDialog`.

### Sub-phase 4B-iv — Print/invoice view + Excel export + list-level CSV export
- `src/components/generate-bill/toll-bill-print-view.tsx` — mirrors `runsheet-bill-print-view.tsx`'s layout but with "INVOICE" heading (already used by Runsheet's print view, so identical here) and the 9-column toll table instead of the 3-column line-items table. Same two-column supplier/IOCL block layout, same GSTIN label positioning convention.
- `src/components/generate-bill/toll-bill-print-toolbar.tsx` — mirrors `runsheet-bill-print-toolbar.tsx` (Print + Export Excel).
- `src/lib/actions/export-toll-bill-xlsx.ts` — mirrors `export-runsheet-bill-xlsx.ts`, raw/unstyled, 9-column line-items sheet.
- `src/app/(shell)/generate-bill/toll-bill/[id]/print/page.tsx` — print route.
- `src/lib/toll-bill/toll-bill-list-csv.ts` — list-level CSV export (spec §5.3's own separate CSV export button, not present on Runsheet's list), one row per bill (not per line item), columns matching the list table. A `Papa.unparse`-based helper mirroring `statement-of-bill-csv.ts`'s shape.
- `toll-bill-list-table.tsx` (from 4B-i) gains the CSV export button, wired to this helper + `downloadBlob`.

## Exit criteria

- 4A: a user with Admin/User role can create and edit a Toll Bill via direct route, with correct validation, Place of Supply correctly wired to the place-of-supply pool (not site), and the diff-based SoB sync working on edit (kept line items preserve payment data, removed line items soft-delete their SoB row, new line items get new SoB rows).
- 4B: the same bill is discoverable and manageable from a list, printable/exportable (Excel per-bill, CSV list-level), has working Payment Prompt-driven status updates cascading to all linked SoB rows, and Admin-only soft-delete cascading to all linked SoB rows.
- Together: spec §5.3 fully implemented, including both named bug fixes (§13 item 7 — no more silent payment-data loss on edit — and §13 item 13 — Place of Supply wired correctly) and the same validation-gap fix already applied to Runsheet Bill.

## Next step

Sub-phase 4A-i is the next unit of work. It gets its own implementation plan via the writing-plans skill.
