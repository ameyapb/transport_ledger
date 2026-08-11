# Phase 1 — Historical Data Migration (Design)

## Context

Phase 1 sub-plans 1-4 (entry form, save validation, entries table/filter bar,
export/import, admin-editable config lists) are complete. The roadmap's last
remaining Phase 1 item was historical data migration, previously blocked
because the POC's ~2,214-row historical dataset wasn't present anywhere in
this repo. That data is now available at `docs/manifest-export.csv`
(2,213 data rows).

## What this closes

Only the historical-migration gap. Everything else the Phase 1 roadmap entry
lists (form groups, validation chain, toll logic, entries table, export,
import, config lists, soft-delete + PIN on delete) is already shipped. Trash
restore is explicitly Phase 5 scope and Statement of Bills is explicitly
Phase 4 scope — neither is touched here.

## Data check (already performed)

- CSV header row matches `EXPORT_COLUMNS` labels in
  [src/lib/constants/export-columns.ts](../../../src/lib/constants/export-columns.ts)
  exactly, column for column, in the same order.
- All 11 numeric columns (`Vehicle Qty`, `RTKM`, `Rate`, `Bill Amount`,
  `Short Qty`, `Shortage Rate`, `Short Amount`, `Toll Amount`, `Cash Toll`,
  `Toll Short`, `Payment Recd`) contain either a valid number or a blank —
  no non-numeric junk that would silently coerce to `0` via the importer's
  `Number(rawValue) || 0`.
- `Date of Loading` is ISO `YYYY-MM-DD` throughout, matching the `date`
  column type — no reformatting needed.
- Every row has at least one of Vehicle No / Shipment No / LR No populated,
  so nothing will be silently skipped by the importer's minimum-identification
  check.

Conclusion: the existing import pipeline (header-name mapping, numeric
coercion, dedup-by-signature, server-side minimum-identification re-check)
needs no changes to consume this file. This is a data-loading task, not a
code task.

## Approach

1. Create `docs/manifest-export-sample.csv` — the real header row plus the
   first 5 data rows of `docs/manifest-export.csv`, unmodified otherwise.
2. Run the app locally, open `/entries`, use the existing Import Data dialog
   to upload the sample file.
3. Confirm in the browser:
   - Summary toast reports 5 imported, 0 duplicates.
   - All 5 rows appear in the entries table with correct field values.
   - `Bill Amount` (generated column) computes correctly for at least one row
     with `rtkm` populated and one without, confirming the generated-column
     formula behaves the same on imported data as on form-entered data.
4. Update `docs/implementation-roadmap.md` Phase 1 status paragraph: mark the
   migration path as proven via a 5-row smoke test, full 2,213-row load
   explicitly deferred (not silently implied done).

## Explicitly deferred

- The full 2,213-row load. Same dialog, same mechanics, proven to work by
  the 5-row test — a follow-up run, not a new implementation. Doing it later
  is just re-running step 2 above against `docs/manifest-export.csv` instead
  of the sample.
- Any dedup against the 5 sample rows already present when the full load
  eventually runs — the existing signature-based dedup
  (`vehicleNo|shipmentNo|dateOfLoading|lrNo`, lowercased) already handles
  this automatically, since the sample rows are an exact prefix of the full
  file.

## Testing

No new code, so no new automated tests. The import pipeline's existing test
coverage (`import-shipments.test.ts`, `import-dedup.test.ts`,
`import-data-dialog.test.tsx`, `shipment-csv` tests) already covers the
mapping/dedup/insert logic this migration exercises. Verification here is
manual: the browser check in step 3 above.

## Risk / rollback

Soft-delete already exists on `shipments` (delete button + PIN-gated
`deleted_at`), so if the 5 imported rows need to be removed, that's a normal
delete through the UI — no special rollback procedure needed.
