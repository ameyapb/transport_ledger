# Runsheet Bill: Admin-only delete + Print/invoice view + Excel export

Design for roadmap sub-phases 3B-iii and 3B-iv under [Phase 5 sub-plan 3B](../plans/2026-08-22-phase5-subplan3b-runsheet-bill-list-print-payment-delete.md). Two sub-phases, designed together, implemented and verified one at a time per CLAUDE.md's phase-sizing rule.

## Sub-phase 3B-iii — Admin-only delete

### Server action

`deleteRunsheetBill({ id }): Promise<{ success: true } | { success: false; error: string }>` in `src/lib/actions/delete-runsheet-bill.ts`, mirroring `deleteStatementOfBillRow` (`src/lib/actions/delete-statement-of-bill-row.ts`) exactly:

1. `getCurrentProfile()` + `hasRole(profile, [USER_ROLE_ADMIN])` check; returns `NOT_AUTHORIZED_ERROR` if not Admin.
2. Soft-deletes the `runsheet_bills` row: `update({ deleted_at: <now ISO> }).eq("id", id)`.
3. If that write fails, returns a write-failed error immediately.
4. Cascades the same `deleted_at` timestamp to any linked `statement_of_bills` row via `.eq("linked_bill_id", id)` — same lookup key `updateRunsheetBillPayment` already uses for its payment cascade.
5. The cascade failure is **non-fatal**: logged via `console.error` with structured JSON (action label, billId, actorId, error, note, timestamp) but does not fail the overall action, since the bill's own delete already succeeded — same non-fatal pattern as the existing payment-cascade action.
6. On full success, logs a structured `console.log` audit entry (action label, billId, actorId, timestamp) and returns `{ success: true }`.

### UI

- `RunsheetBillListTable` (`src/components/generate-bill/runsheet-bill-list-table.tsx`) gains a delete button in the Actions column, gated to `currentUserRole === USER_ROLE_ADMIN` only (stricter than the existing Update Payment gate, which allows Admin+User).
- Reuses the existing shared `ConfirmDeleteDialog` component, same as `DeleteStatementOfBillRowButton` (`src/components/statement-of-bills/delete-statement-of-bill-row-button.tsx`). New `RunsheetBillDeleteButton` component follows that file's shape: local dialog-open state, `handleConfirm` calls the action, toasts error or success, calls `onDeleted` (wired to the list's existing `onRowChanged` → `router.refresh()`).
- Confirm dialog row label: `row.iocl_bill_number || row.bill_no || "this bill"` (same fallback style the list already renders for those two columns).

### New constants (added to `src/lib/constants/runsheet-bill-list.ts`)

- `DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL`
- `DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED`
- `DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE`

### Testing

- Action unit tests mirroring `delete-statement-of-bill-row.test.ts`: non-admin rejected, write failure surfaced, cascade failure logged but non-fatal and still returns success, successful delete logs audit entry.
- Component test for `RunsheetBillDeleteButton` mirroring `delete-statement-of-bill-row-button.test.tsx`.
- `RunsheetBillListTable` test updated to assert the delete button only renders for Admin.

## Sub-phase 3B-iv — Print/invoice view + Excel export

### Print/invoice view

`RunsheetBillPrintView` component (`src/components/generate-bill/runsheet-bill-print-view.tsx`), pure presentational, takes a single `record: RunsheetBillRecord` prop (the same type `getRunsheetBillById` already returns). Layout per spec §5.2 Print/View:

- Top-right bill/date block (IOCL Bill Number, Bill No., Date).
- Two-column block: supplier name/address on one side, IOCL (recipient) details on the other. GSTIN field placement follows the spec's already-noted swap — `gstin_na` (labeled "GSTIN Number (buyer)" on the form) prints under the **supplier** block, `gstin_number` prints under the **IOCL/recipient** block. This is just rendering the two existing fields in their documented (already-correct) positions — no new bug-fix required.
- Line-items table: Sr.No, Description, Amount (3 columns, from `record.line_items`).
- Totals block: amount-in-words (via existing `amountInWords(record's total)`) plus numeric total.
- Signature block: `For {supplier_name} / Authorized Signatory`.

Styled `hidden print:block` the same way `StatementOfBillsPrintView` is `hidden print:table`, so it only renders in the browser print flow.

### Route

New route `/generate-bill/runsheet-bill/[id]/print` (server component): fetches via existing `getRunsheetBillById(id)`, calls `notFound()` if the record is missing (deleted or bad id, matching `getRunsheetBillById`'s existing `deleted_at is null` filter). Renders a client wrapper with:

- A "Print" button calling `window.print()`.
- An "Export Excel" button calling the new export action, decoding the returned base64 into a download (same client-side download pattern already used for the SoB xlsx export).
- The `RunsheetBillPrintView` itself.

`RunsheetBillListTable` gets a "View/Print" link per row (alongside the existing Edit link), pointing at this route.

### Excel export

`exportRunsheetBillXlsx(record: RunsheetBillRecord): Promise<{ success: true; base64: string } | { success: false; error: string }>` in `src/lib/actions/export-runsheet-bill-xlsx.ts`, mirroring `exportStatementOfBillsXlsx`'s ExcelJS shape. Explicitly "raw, no borders" per spec — no cell-style replication attempted. Single worksheet, layout:

1. Leading key/value rows for bill metadata: IOCL Bill No., Bill No., Date, Vendor Code, Supplier Name + Address, Site + Address, GSTIN (buyer), GSTIN Number, Reverse Charge, Place of Supply, Period, HSN/SAC.
2. A blank row, then the line-items table: header row (Sr.No, Description, Amount) + one row per line item.
3. A trailing Total row (amount-in-words + numeric total).

### New constants (added to `src/lib/constants/runsheet-bill-list.ts` or a new `runsheet-bill-print.ts` if the list grows too large)

- Print view labels (e.g. "Authorized Signatory", "For", section headings) if not already trivially inline.
- `EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED`, `EXPORT_RUNSHEET_BILL_SUCCESS_XLSX`, `EXPORT_RUNSHEET_BILL_FILE_BASENAME`.

### Testing

- `RunsheetBillPrintView` render test: verifies all fields present, GSTIN fields render under the correct block, line items and totals render correctly, amount-in-words matches `amountInWords`.
- `export-runsheet-bill-xlsx.test.ts` mirroring `export-statement-of-bills-xlsx.test.ts`: verifies worksheet structure (metadata rows, line-item rows, total row) from a sample `RunsheetBillRecord`.
- Print route test (if the codebase's route-testing convention supports it) or a straightforward server-component smoke test verifying `notFound()` on a missing id.

## Out of scope

- Toll Bill's own delete/print/export (sub-plan 4).
- Any change to the Runsheet Bill form, save/update actions, or payment cascade — those are already complete (3A, 3B-i, 3B-ii).
- Unified Trash view (Phase 6) — this delete only soft-deletes; it does not surface trashed rows anywhere yet.
