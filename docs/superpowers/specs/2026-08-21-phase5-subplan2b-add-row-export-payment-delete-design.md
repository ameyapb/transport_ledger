# Phase 5 Sub-plan 2B — Add Row, Export/Print, Update Payment, Delete (Statement of Bills)

**Date:** 2026-08-21
**Status:** Approved, ready for implementation planning.

## Context

Sub-plan 2A ([plan](../plans/2026-08-21-phase5-subplan2a-statement-of-bills-table.md)) shipped a read-only Statement of Bills (SoB) view: the full 25-column table, filters, and a column-visibility popover. It explicitly deferred everything write-related. The roadmap's Sub-plan 2B closes that gap: manual "+ Add Row" for unlinked entries, Export CSV/Excel/JSON/copy + Print (acting on the filtered + visible-column set), Update Payment (SoB-local only — no bill exists yet to cascade to), and Admin-gated soft-delete.

Per the decomposition design ([2026-08-18-phase5-generate-bill-decomposition-design.md](2026-08-18-phase5-generate-bill-decomposition-design.md)), 2B intentionally does **not** implement two-way payment sync between an SoB row and a linked bill — that's Sub-plan 5's job, once Runsheet/Toll bill generation (Sub-plans 3-4) actually produce linked bills to sync with.

Per CLAUDE.md's phase-sizing rule, 2B is too large for a single session (it bundles four largely-independent concerns). This design covers all of 2B's scope; implementation is split into three sub-plans (2B-i, 2B-ii, 2B-iii), each its own session-sized plan with its own check-in.

## Scope decisions (confirmed)

1. **Add Row creates a fully freeform, standalone SoB row** — not a shipment-picker flow. There is no `is_manual` flag in the schema; a row is "manual" simply because `linked_bill_id`/`linked_bill_type` are both left `null` on insert. This matches spec §13 item 6's resolution (manual entry stays available, no bill linkage required).
2. **Payment Prompt is built as a shared, reusable component now** (`PaymentPromptDialog`), even though only SoB wires it up in 2B. Sub-plan 5 reuses the same component for Runsheet/Toll lists and adds the cascade-to-linked-bill logic in the `onSubmit` wiring at that call site — not inside the dialog itself.
3. **Add Row shows one input per column, across all 25 columns** — mirrors Documents' `AddDocRowDialog` pattern exactly (input type inferred from each column's `kind`), rather than a curated subset with inline-edit-later (SoB's table has no inline-edit today, and adding one is out of scope here).
4. **All export formats (CSV/XLSX/copy/print/JSON) narrow to the same filtered + visible-column row set.** This deliberately diverges from Entries' `shipmentsToJson`, which serializes full unfiltered records — that's treated as an Entries-specific quirk, not a pattern to replicate into a second domain. Spec §4.B's own wording ("Export CSV / Export Excel / Print act on the currently filtered + currently visible-column set") already implies this; extending it to JSON/copy keeps all five formats consistent with each other.
5. **Delete is Admin-only, role-checked in the server action** — no PIN, matching every other real-build delete (`deleteShipment`, `deleteDocRow`). This resolves spec §13 item 9 (SoB previously used a separate "Trash PIN" in the POC; the real build unifies all deletes to the same Admin role-gate). RLS already permits `admin`+`user` at the `update` policy level (soft-delete is a `deleted_at` update, and there's no separate `delete` policy on this table — consistent with `shipments`/`doc_rows` precedent), so the Admin-only restriction is enforced purely in the server action, same as existing precedent.

## Sub-plan 2B-i — Add Row

**New:**
- `src/components/statement-of-bills/statement-of-bills-add-row-dialog.tsx` — `StatementOfBillsAddRowDialog({ open, onOpenChange, onRowAdded })`. Builds a blank `Record<StatementOfBillColumnKey, string>` from `STATEMENT_OF_BILLS_COLUMNS`, renders one input per column with type inferred from each column's `kind` (text/number/date), mirroring `AddDocRowDialog`'s shape.
- `src/lib/actions/add-statement-of-bill-row.ts` — `addStatementOfBillRow(values): Promise<AddStatementOfBillRowResult>`. Role-gates via `hasRole(profile, [USER_ROLE_ADMIN, USER_ROLE_USER])` (matches `addDocRow`'s insert-role scope, and the table's `insert` RLS policy). Inserts with `linked_bill_id: null, linked_bill_type: null` explicitly. Structured audit `console.log` matching the `addDocRow`/`deleteShipment` shape. Revalidates the entries route.

**Changed:**
- `src/components/statement-of-bills/statement-of-bills-section.tsx` — adds a "+ Add Row" button gated on the existing `currentUserRole` prop (Admin+User visible, same visibility rule as Entries' "+ New Entry"), dialog open state, and a callback to refetch/append the new row.

**Out of scope:** no shipment picker, no bill linkage, no inline cell editing on the table itself.

## Sub-plan 2B-ii — Export / Print

**New:**
- `src/components/statement-of-bills/statement-of-bills-export-dialog.tsx` — own component (not shared with Entries' `ExportColumnsDialog`, consistent with 2A's precedent of a separate column-visibility popover for SoB). Same format-options-array pattern: xlsx/copy/csv/json/print buttons.
- `src/lib/statement-of-bills/build-export-rows.ts` — pure functions mirroring `build-export-rows.ts` for Entries: `filterStatementOfBillsForExport(rows, filters)`, `buildStatementOfBillExportRows(rows, selectedColumnKeys, filters)`. This produces the single column-narrowed row set that **all five formats** consume, per scope decision 4.
- `src/lib/statement-of-bills/statement-of-bill-csv.ts` — CSV via `papaparse` (`Papa.unparse` + BOM prefix, same as Entries).
- `src/lib/statement-of-bills/statement-of-bill-json.ts` — JSON export of the same narrowed rows (diverges from Entries' full-record JSON per scope decision 4).
- `src/lib/actions/export-statement-of-bills-xlsx.ts` — server action using `exceljs`, same base64-response/client-decode pattern as `exportShipmentsXlsx`.
- `src/components/statement-of-bills/statement-of-bills-print-view.tsx` — hidden `print:table` element analogous to `entries-print-view.tsx`, fed the same narrowed rows/columns.

**Changed:**
- `statement-of-bills-section.tsx` — renders the export dialog trigger and the print view, threading the same filtered rows / visible column keys already computed for the on-screen table.

**Note:** this sub-plan touches the most new files (~6-7) of the three; if it runs long mid-session, the natural checkpoint split is "CSV/JSON/copy (client-only formats)" vs. "XLSX server action + print view" — call this out at plan-review time rather than deciding now.

**Out of scope:** no changes to Entries' export dialog or column picker; no shared component extraction between the two domains' export dialogs (matches established convention — Documents doesn't share export code with Entries either).

## Sub-plan 2B-iii — Payment Prompt, Update Payment, Delete

**New:**
- `src/components/shared/payment-prompt-dialog.tsx` — `PaymentPromptDialog({ open, onOpenChange, status: "partial" | "received", onSubmit })`. Fields: Amount Received (number), Payment Details (textarea, force-uppercased on input per spec §6). `onSubmit(amountReceived, paymentDetails): Promise<Result>` is the caller's responsibility — this component knows nothing about SoB, bills, or cascading. Choosing "Payment Pending" from the triggering dropdown never opens this dialog (a no-op per spec §6).
- `src/lib/actions/update-statement-of-bill-payment.ts` — `updateStatementOfBillPayment({ id, status, amountReceived, paymentDetails })`. Role-gates via `hasRole(profile, [USER_ROLE_ADMIN, USER_ROLE_USER])` (matches the table's `update` RLS scope). Writes `payment_status` (uppercased), `amt_received`, `payment_details` to the SoB row only — **no cascade to `linked_bill_id`**, even when one is present; that logic is explicitly Sub-plan 5's addition, not 2B's.
- Row-level "Update Payment" dropdown/trigger UI in the SoB table (Payment Pending / Partial Paid / Payment Received), always resetting to the Pending placeholder per spec §6, opening `PaymentPromptDialog` only for the two non-Pending choices.
- `src/lib/actions/delete-statement-of-bill-row.ts` — `deleteStatementOfBillRow({ id })`, copying `deleteShipment`'s exact shape: `getCurrentProfile()` + `hasRole(profile, [USER_ROLE_ADMIN])` + `deleted_at` update + structured audit log.
- Row-level delete trash-icon button wired through the existing shared `ConfirmDeleteDialog`, visible Admin-only (mirrors Documents' `DeleteDocRowButton`).

**Changed:**
- `statement-of-bills-table.tsx` — adds the Update Payment control and delete button as row actions, gated by `currentUserRole`.

**Out of scope:** no wiring of `PaymentPromptDialog` into Runsheet/Toll bill lists (Sub-plan 5), no two-way sync logic of any kind, no changes to `linked_bill_id`/`linked_bill_type` handling.

## Testing

Each sub-plan gets colocated tests for every new module/component/action per CLAUDE.md's testing policy: server action role-gating (Admin/User/Other as applicable) and success/error paths, dialog rendering and submit behavior, and the pure row-building/filtering helpers. Full suite run and `tsc`/lint clean before each sub-plan is considered complete, consistent with every prior phase.

## Non-goals restated (do not leak into 2B)

- No two-way payment sync between an SoB row and a linked bill (Sub-plan 5).
- No Runsheet/Toll list UI at all (Sub-plans 3-4 haven't shipped yet; 2B only touches the SoB sub-tab).
- No unification of SoB's column-visibility popover with Entries' export column picker — these remain two separate implementations per spec §4.B and 2A's established precedent.
- No `is_manual` schema flag — manual-ness stays inferred from `linked_bill_id IS NULL`.
