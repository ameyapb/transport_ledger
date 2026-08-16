# Documents Tab: Column & Partition Management UX

## Context

Phase 4 sub-plan 3 shipped per-column and per-partition delete as small trash icons: one permanently visible in every table column header (`documents-table.tsx`), and one permanently visible next to every partition's row-count pill in the rail (`documents-page-client.tsx`). Reviewing the live result, this reads as visually awkward: a destructive icon sits at rest next to every column and every partition, all the time, competing with the actual content it's supposed to only occasionally act on.

This spec replaces that always-visible-icon pattern with two separate, purpose-built surfaces, arrived at through iterative mockups (`.superpowers/brainstorm/25-1786893419/content/`):

1. A lightweight, non-destructive **"Columns" visibility popover** — the everyday control, available to any role, for hiding/showing columns in view. Mirrors the existing `ColumnVisibilityPopover` pattern already shipped in Entries (`src/components/entries/column-visibility-popover.tsx`) almost exactly.
2. A separate, deliberate **"Manage Columns" / "Manage Partitions" dialog** — admin-only, opened by its own toolbar button, where actual soft-delete happens. This is where the Phase 4b `deleteDocColumn` / `deleteDocPartition` server actions (already built and tested, currently wired to the awkward header/rail icons) get their new, better home.

Both surfaces exist because they serve genuinely different intents: hiding a column is frequent, harmless, and instantly reversible — anyone should be able to do it without a second thought. Deleting a column is rare, deliberate, and (though soft) not something to trip into by hovering the wrong header. Collapsing them into one control was tried in intermediate mockups (a single popover, checkbox = delete; a "hidden until edit mode" toggle inside the same popover) and both blurred that distinction. Two separate surfaces removes the ambiguity entirely.

## Column Visibility Popover

**Location:** `documents-table-toolbar.tsx`, next to the existing "+ Add Row" / "+ Add Column" buttons, admin-and-editable-gated the same way those already are (rendered only when `editable` is true, matching current toolbar visibility — this is not a new gate).

**Behavior — identical shape to Entries' `ColumnVisibilityPopover`:**
- Trigger button, label "Columns", opens a `Popover` listing every column in the current partition with a checkbox per row, checked = visible.
- Unchecking a column hides it from `DocumentsTable` immediately — no confirm dialog, since it's fully reversible and touches no server state.
- Footer includes "Select all" (matches `EXPORT_DIALOG_SELECT_ALL_LABEL` wiring in the Entries version); no "Clear all" — leaving zero columns visible in Documents has no useful equivalent to Entries' export-all-columns-then-filter flow, so it's omitted rather than copied for symmetry's sake.
- No grouping needed (Entries groups by `ColumnGroup`; Documents columns are flat per partition, so the popover renders a single flat list).

**Persistence:** per-user, per-partition, via the existing `useLocalStorageState` hook (already used for Entries' `visibleColumnKeys` at `ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY`). Storage key is namespaced by partition id (e.g. `docs-visible-columns:{partitionId}`) since different partitions have entirely different column sets. Default: all columns visible (no column starts hidden).

**Role gating:** none beyond the existing `editable` gate. This is not a destructive or structural action — every role that can view the Documents table can toggle what it sees.

**Data model impact:** none. This is pure client-side view state. It does not read or write `doc_columns.deleted_at`, and it does not affect what any other user sees.

## Manage Columns Dialog (delete)

**Location:** a second, admin-only toolbar button — "Manage Columns" — next to the "Columns" popover trigger, gated on `isAdmin` (same role check `deleteDocColumn` already enforces server-side).

**Behavior:**
- Opens a dialog (not a popover — deliberately heavier-weight to signal "this is a different kind of action" than the lightweight visibility toggle next to it) listing every column in the current partition: label, type tag (text/number/date), and a trash icon per row.
- Clicking a row's trash icon opens the existing `ConfirmDeleteDialog` with its current description copy (`Delete "{label}"? This column will be soft-deleted; existing cell values in this column are kept but hidden.`) — unchanged from Phase 4b.
- On confirm, calls the existing `deleteDocColumn({ columnId })` server action, unchanged. One column deleted per confirm round-trip — no batch delete in this pass (the intermediate "checkbox = delete, batch confirm" mockup was explicitly rejected as a scope change beyond what this pass should carry).
- Dialog has a single "Close" button; no separate save step, since each delete already commits on its own confirm.
- Column reordering (a drag-handle placeholder appeared in one mockup iteration) is explicitly **out of scope** for this pass — no reorder affordance ships now. Noted here so it isn't silently lost: if reordering is wanted later, this dialog is the natural home for it.

**Removed:** the per-column trash icon in `documents-table.tsx`'s `TableHead` (and the now-empty trailing `isAdmin`-gated `TableHead` if nothing else occupies it — re-check against the "Ignore Age" column and row-delete column before removing, since those are separate existing columns that must stay). Table headers return to plain labels with zero icons at rest.

## Manage Partitions Dialog (delete)

**Location:** a new "Manage Partitions" button in the rail, next to the existing "+ Add Partition" control, admin-gated the same way.

**Behavior:** same shape as Manage Columns — dialog listing every partition by name with a trash icon per row, routing into the existing `ConfirmDeleteDialog` and `deleteDocPartition({ partitionId })` action, unchanged from Phase 4b. Deleting the currently active partition still triggers the existing `handlePartitionDeleted` active-tab-reassignment logic in `documents-page-client.tsx` — that logic is untouched by this spec, just re-triggered from a different UI entry point (the dialog's confirm callback instead of the rail's inline button).

**Removed:** the per-partition trash icon next to each `TabsTrigger`'s row-count pill. The rail's `TabsTrigger` markup returns to just name + count pill, no icon, no `event.stopPropagation()` workaround needed (that existed only because the old delete button was nested inside the clickable tab trigger — removing it removes the reason for the workaround).

**No visibility popover for partitions:** partitions don't get a "Columns"-style hide/show control. There are typically few partitions (5-6 today) versus many columns per partition (up to 12+), so the clutter problem that motivated the columns popover doesn't apply the same way, and hiding a whole partition's data from view without deleting it has less obvious value than hiding one column.

## What doesn't change

- `deleteDocColumn` and `deleteDocPartition` server actions: unchanged signature, unchanged behavior, unchanged tests. Only their UI entry point moves.
- `ConfirmDeleteDialog`: unchanged, reused as-is by both new dialogs.
- Row delete (`DeleteDocRowButton`, the trailing per-row trash icon in the table body): unchanged, out of scope for this spec. It wasn't flagged as awkward — it lives in its own dedicated trailing column, matching the established pattern, and stays exactly as it is.
- `useLocalStorageState`: reused as-is, no changes to the hook itself.

## Open items for the implementation plan to size explicitly

- Exact toolbar layout: whether "Columns" and "Manage Columns" sit as two buttons side by side in `documents-table-toolbar.tsx`, or "Manage Columns" is visually secondary (e.g. smaller/ghost variant) to keep emphasis on the safe, frequent control.
- Whether the "Manage Columns" / "Manage Partitions" dialogs share a single generic `ManageEntitiesDialog` component (parameterized by entity label, list, and delete action) or are two small dedicated components mirroring each other — worth deciding at plan time against the codebase's existing DRY threshold, not before real duplication exists.
