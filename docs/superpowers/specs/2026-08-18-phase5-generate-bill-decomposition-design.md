# Phase 5 — Generate Bill Tab (+ Statement of Bills): Decomposition Design

**Status:** Approved, not yet implemented.

## Why this doc exists

Phase 5 as scoped in [implementation-roadmap.md](../../implementation-roadmap.md#phase-5--generate-bill-tab--statement-of-bills) bundles bill authoring for two distinct bill types (Runsheet, Toll), a 25-column billing ledger with two-way payment sync, a shared Payment Prompt modal, and several bug fixes from [manifest-ledger-spec.md](../../manifest-ledger-spec.md) §5, §6, §13. Per CLAUDE.md's phase-sizing rule, this is too large for one session — it needs a small, bounded file set per phase, not several unrelated concerns bundled together. This doc records the sub-phase split (mirroring how Phases 1-4 were each split into sub-plans) so each sub-plan can get its own focused design + plan when it's picked up.

None of Phase 5's tables exist yet (`statement_of_bills`, `runsheet_bills`, `toll_bills` are still just names in the Phase 0 schema sketch) and both `/generate-bill` and the Statement of Bills sub-tab are literal `"Coming in Phase 5."` stubs — this is a from-scratch build, not a refactor.

## Sub-phase split

Dependency order: Statement of Bills needs a schema and a table to render before anything can auto-populate it, so schema comes first and the SoB table comes before either bill type. The two bill types are independent of each other but both feed SoB, so they're sequenced after it. Payment Prompt + full two-way sync closes the loop last, once both bill list surfaces exist to wire it into.

### Sub-plan 1 — Schema + shared option pools
- Tables: `statement_of_bills`, `runsheet_bills`, `toll_bills`, and a shared option-pool table (vendor codes, supplier names+addresses, site addresses, GSTIN-NA options, places of supply — spec §9's `manifest-runsheet-bill-options-v1`, shared by both bill types per spec §5.3).
- `deleted_at` soft-delete column on all three, following the established pattern (Phase 1 shipments, Phase 4 doc rows).
- RLS mirroring the existing shipments/documents matrix (select any authenticated user, insert/update admin+user, delete admin-only per this doc's confirmed decision below).
- No UI. Added to the single pre-production master migration file per project migration policy.

### Sub-plan 2 — Statement of Bills table + manual Add Row
- Full 25-column table (spec §11.2), column-visibility picker (separate from Daily Loading's export picker, per spec §4.B), date-range filter (Loading Date falling back to Bill Date), Vehicle/Payment Status filters.
- Manual "+ Add Row" for unlinked entries (spec §13 item 6 — kept, per existing roadmap wording: manual entry stays available alongside bill-generated rows).
- Export CSV/Excel, Print, acting on the filtered + visible-column set.
- Canonical date storage fixed at the schema/write layer (spec §10.12, §12): no ISO-vs-DD.MM.YYYY split — store one canonical format, format only at display/print time. This resolves the Toll Bill ISO-date bug (spec §4.B) at the source rather than patching it in sub-plan 4.
- No bill-linkage/two-way-sync logic yet (no bills exist to sync with at this point) — Update Payment writes only to the SoB row itself. Full two-way sync lands in sub-plan 5.

### Sub-plan 3 — IOCL Runsheet Bill
- Full form (spec §5.2 field table), list view, print view.
- Shared option pools wired in (from sub-plan 1's tables) with "Save for Future Bills" vs "Use Once Only" — fixed so Use Once Only actually applies for Supplier Name and Site Address (spec §13 item 14 / §5.2 bug).
- Auto-description logic fixed to only overwrite descriptions still matching the previous auto-text (spec §5.2 bug).
- Minimum required-field validation before save (spec §5.2 gap).
- On Save: creates one aggregate Statement of Bills row per bill (spec §4.B note, confirmed to stay as-is per this doc's decision below); on Update: in-place update of that same row's snapshot fields, not create-new.

### Sub-plan 4 — IOCL Toll Bill
- Full form (spec §5.3 field table, 9-column line items), list view, print view, list-level CSV export.
- Place of Supply fixed to read/write the correct shared list, not the site-address pool (spec §13 item 13 / §5.3 bug).
- On Save: one Statement of Bills row per line item (spec §4.B note, kept as-is).
- On Update: the highest-priority fix in the spec (§13 item 7) — edit no longer deletes-and-recreates linked SoB rows outright. Replaced with confirm-before-discard (or in-place diff/update) so payment data already recorded isn't silently lost.
- Same minimum-required-field validation as sub-plan 3.

### Sub-plan 5 — Payment Prompt + two-way sync completion + delete unification
- Shared Payment Prompt modal (spec §6): Amount Received + Payment Details (force-uppercased), triggered from Update Payment on SoB rows, Runsheet Bill list, and Toll Bill list alike.
- Full two-way sync: updating payment status from either an SoB row or its source bill (Runsheet/Toll) pushes the same status/amount/details to the other side, via the real FK relationship established in sub-plan 1 (not the POC's string-ID linking).
- Soft-delete + role-gated delete (Admin only) for bills and SoB rows — one consistent role check replacing the POC's split Delete-PIN/Trash-PIN (spec §13 item 9, confirmed below).
- "All Bills" landing tile (spec §5.1 item 4): lists everything saved across both bill types, filterable by category/status, cascading delete to trash linked SoB rows.
- "Export All Data" tile (spec §5.1 item 5) and placeholder tiles for IOCL Manual Bill + the generic shipment-picker flow (confirmed below) — both explicitly out of scope for logic, tiles only.

## Confirmed decisions (this doc)

These resolve open items from spec §13 that Phase 5 touches, confirmed with the business owner during this design pass:

1. **Runsheet vs. Toll SoB row cardinality (spec §13 item 8):** kept as-is. Runsheet produces one aggregate summary row per bill; Toll produces one row per line item. Not unified — Runsheet bills genuinely don't map to individual shipments the way Toll's line items do.
2. **SoB row delete role (spec §13 item 9):** fully unified to Admin-only, same check used for shipment and document-row delete. No special-casing for manually-added (unlinked) SoB rows.
3. **Out-of-scope tiles (spec §13 items 1-2):** IOCL Manual Bill and the generic shipment-picker flow both get explicit "not yet available" placeholder tiles on the Generate Bill landing page (sub-plan 5), rather than being omitted from the 5-tile layout entirely. No logic behind either tile.

## Exit criteria (unchanged from roadmap)

Both real bill types fully functional, Statement of Bills fully wired to live bill data, no silent data-loss path on edit.

## Next step

Sub-plan 1 (schema + shared option pools) is the first unit of work. It gets its own design doc and implementation plan when picked up, following the same pattern as Phase 4 sub-plan 1.
