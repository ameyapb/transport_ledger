# Documents Tab UX Redesign

## Context

Phase 4 (Documents tab) is functionally complete per the roadmap, but live use surfaces a UX problem structural enough to make the tab unpleasant to use day-to-day. Investigated via direct code reading (`documents-table.tsx`, `document-cell.tsx`, `documents-page-client.tsx`, `documents-table-toolbar.tsx`) and a live browser session (Playwright against the local dev server, logged in as admin) rather than assumption.

Confirmed scale from the seed migration (`supabase/migrations/0001_phase1_shipments_and_config.sql`): Vehicle Documents has 16 columns, Personal Insurance has 15. Seeded row counts: Vehicle Documents 43, Personal Insurance 11 (dev DB currently has fewer rows from ad hoc testing, but production seed scale is what this design targets).

**Root cause, confirmed live:** every cell, in every row, at all times, renders as a live `Input` component (bordered textbox) with an inline status `Badge` and `CellSaveIndicator` dot next to date cells. There is no read/display state distinct from the edit state — the table *is* a giant always-on form. At 16 columns wide this also forces immediate horizontal scroll with no way to keep track of which row you're looking at once the identity column scrolls out of view. Clicking "+ Add Row" confirmed live: it splices a fully blank row (`dd-mm-yyyy` placeholders, empty text boxes) into the top of the live grid, with zero guidance on what belongs in which field, indistinguishable in kind from real data except for a temporary green highlight.

This is a viewer/editor mismatch: the dominant use case for a compliance tracker is *scanning* for what's expiring, but the dominant interaction model is *editing every field of every row simultaneously*.

Out of scope for this design: `useDocCellAutosave`, the `set_doc_row_value` RPC, expiry/age status bucketing logic (`bucketExpiryStatus`, `bucketVehicleAgeStatus`), role gating rules, Manage Columns/Manage Partitions dialogs (reviewed live, judged acceptable as-is), and the Columns visibility popover (also acceptable as-is). None of these are touched.

## 1. Row-level view/edit mode

**Default state (read view), per row:** each cell renders as plain text (the value) plus its status badge shown inline next to it — no `Input` border, no `CellSaveIndicator` dot, no date-picker chrome. This is visually close to today's `editable={false}` viewer rendering path in `DocumentCell`, but now applies to admin/user roles too when a row is not the one being edited, rather than being permanently tied to role.

**Entering edit mode:** clicking anywhere in a row's data cells (not the row-delete button, not the Ignore Age checkbox) sets that row as the active editing row. Only one row can be in edit mode at a time. While editing, that row's cells render exactly as they do today: live `Input` fields, inline badge, save-dot, existing debounce/autosave behavior — completely unchanged pipeline, only the trigger for showing it changes.

**Leaving edit mode:** clicking outside the row, pressing Escape, or clicking into a different row (which becomes the new edit target) reverts the previous row to read view. Because autosave already commits on change/blur today, leaving edit mode never has to "save" anything itself — it only stops rendering inputs.

**State ownership:** `editingRowId: string | null` lives in `DocumentsTable` (the natural common ancestor of all rows). `DocumentCell` and `IgnoreAgeCell` gain a `isRowEditing: boolean` prop that switches between the existing input rendering and a new plain-text-plus-badge rendering. No changes to `useDocCellAutosave`, the RPC, or bucketing logic.

**Role interaction:** the `editable={false}` viewer role is unaffected — it already renders every row as static text with zero inputs, so it has no edit mode to enter and this section is a no-op for that role.

## 2. Status filter chips + sticky identity column

**Filter chips:** a row of chips above the table, next to "+ Add Row" — **All**, **Expired**, **Warning**, **OK** — each labeled with a count. Clicking a chip filters the rendered rows to only those whose row-level severity matches; "All" (default) shows every row. This is a client-side filter over `orderedRows`, no server round-trip, no persistence across navigation (resets to "All" on partition switch / page load).

Row-level severity for the chip counts and filter reuses the *existing* `resolveRowSeverity` function already defined in `documents-table.tsx` (worst-of-all-date-columns-in-the-row: any Expired cell makes the row Expired, else any Warning cell makes it Warning, else OK). This is deliberately **not** `computePartitionStatusCounts`, which counts individual date *cells* across the partition (used today for the rail's "N expired / N warning" pills) — a per-row filter needs per-row classification, not a cell-level tally. `resolveRowSeverity` needs to be exported from `documents-table.tsx` (or lifted into `lib/documents/` alongside its siblings) so both the table body and the new chip-count computation can call the same function — first second-consumer moment for it, extract per the DRY rule in CLAUDE.md.

**Sticky identity column:** the same column `resolveRowLabel` already picks (the partition's first `type: "text"` column) gets `sticky left-0` positioning with an opaque background (mirroring the header's existing `sticky top-0 z-10 bg-card` pattern, applied to the horizontal axis instead), so it stays pinned in view while the remaining columns scroll underneath it horizontally. This directly fixes the "lose track of which row you're on" problem hit live when scrolling right on Vehicle Documents' 16 columns.

## 3. Add Row as a dialog form

**Replaces:** the current behavior where "+ Add Row" immediately calls `addDocRow` server-side and splices a fully blank row into the live table for in-place editing.

**New behavior:** "+ Add Row" opens a `Dialog` listing one labeled input per column in the current partition, typed to match the column (`text` → text input, `number` → number input, `date` → date input) — same shape/spirit as the existing `ManageEntitiesDialog`/`DocColumnVisibilityPopover`'s add-column form, not a new visual pattern. All fields are optional (matching today's tolerance for blank cells; no new required-field validation is introduced here). Submitting calls `addDocRow` once with the fully-populated values instead of creating-then-editing in place. On success: dialog closes, row is inserted, existing pin-to-top-with-highlight behavior (`NEWLY_ADDED_DOC_ROW_CLASS_NAME`, `newlyAddedRowIds`) is preserved unchanged. Cancel closes the dialog and writes nothing.

**Server action impact:** `addDocRow`'s signature needs to accept an initial `values` payload instead of always creating a blank-values row — a signature change, not a new action. Existing callers (just this one) update accordingly; no other call sites to check per grep.

## What doesn't change

- `useDocCellAutosave`, `set_doc_row_value` RPC, debounce timings — untouched.
- `bucketExpiryStatus`, `bucketVehicleAgeStatus`, `formatVehicleAge` — untouched.
- Manage Columns dialog, Manage Partitions dialog, Columns visibility popover — untouched, reviewed live and judged acceptable.
- Role gating (`editable`, `isAdmin` checks) — untouched; this design changes what renders *within* the editable-role path, not who gets it.
- Row delete (`DeleteDocRowButton`), Ignore Age checkbox — untouched, though Ignore Age's clickable area must be excluded from the "click row to enter edit mode" hit area (see Section 1) so toggling it doesn't also open the row for editing.
- Partition rail, status summary strip (`DocumentStatusSummary`), alert banner, nav badge — untouched.

## Open items for the implementation plan to size explicitly

- Section 1 (row view/edit mode) touches `DocumentsTable`, `DocumentCell`, `IgnoreAgeCell` — the highest-risk section since it changes the primary rendering path for every cell; should likely be its own phase.
- Section 2's `resolveRowSeverity` extraction plus filter chips plus sticky column are smaller and could be one phase together, but the sticky-column CSS (interaction with the existing `overflow-x-auto` wrapper and `sticky top-0` header) should be verified live before considering it done — sticky-within-scroll-container positioning has known cross-browser footguns.
- Section 3 (Add Row dialog) is self-contained (one component, one server action signature change) and can be its own small phase.
- Recommended phase order: Section 3 first (smallest, fully independent, immediate relief for the worst-reported pain point), then Section 1 (biggest visual impact), then Section 2 (builds naturally on Section 1's row-level severity already being rendered).
