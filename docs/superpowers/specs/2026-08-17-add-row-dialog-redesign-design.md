# Add Row Dialog Redesign

**Status:** Approved, ready for planning
**Context:** Phase 4 of the Documents tab landed with a functional `AddDocRowDialog` (`src/components/documents/add-doc-row-dialog.tsx`), but it renders inside the default shadcn `DialogContent`, which caps width at `sm:max-w-sm` (~24rem). With partitions holding 6+ columns, the form becomes a single-column list inside a fixed `max-h-[22rem]` scroll area — the screenshot that prompted this spec shows a cramped, scrollable list of `dd-mm-yyyy` inputs with no visual hierarchy and no feedback about what the row will look like once saved.

This spec covers a visual and structural redesign of that one dialog only. No other Documents tab surface changes.

## Goal

Replace the narrow single-column dialog with a wide, two-panel layout: a 2-column form on the left, and a live-updating preview of the row (values plus computed status badges) on the right — so the user sees expiry/warning/OK status before they ever submit.

## Approach chosen

Explored via the visual companion (mockups: grouped 3-column grid, ungrouped 2-column grid, split form+preview). User selected **split form + live preview** (mockup C).

## Layout

- Dialog widens from the current `sm:max-w-sm` to a new size specific to this dialog (e.g. `sm:max-w-3xl`), applied via `className` on `DialogContent` — the shared `Dialog` primitives (`src/components/ui/dialog.tsx`) are not modified, since other dialogs in the app (Manage Columns, Manage Partitions) still want the narrow default.
- Two-panel body, left-to-right on wide viewports:
  - **Left panel — form:** fields laid out in a 2-column CSS grid (`grid-cols-2 gap-x-4 gap-y-3`), one label+input per column, in `column.sortOrder` order (unchanged from today). Below a responsive breakpoint (`md:`), this panel drops to full width.
  - **Right panel — live preview:** a card showing every column's current label and typed value, with a status `Badge` next to any date column's value. Below the `md:` breakpoint, this panel stacks **below** the form instead of beside it (per user's explicit answer — not hidden).
- Footer (Cancel / Add row) stays full-width beneath both panels, matching the existing `DialogFooter` pattern already used elsewhere.

## Live preview behavior

- The preview re-renders on every keystroke from the same `values` state the form already holds — no new state, no debounce, no network call. This is purely a derived view.
- For each date-typed column in `columns`, status is computed exactly the way `DocumentCell` already computes it for saved rows:
  - If the column key matches the partition's `ageColumn`, use `bucketVehicleAgeStatus(value, ignoreAge)`. Since a row's `ignoreAge` doesn't exist yet at add-time, it is treated as `false` (default) for this preview — matches the default a new row is created with.
  - Otherwise use `bucketExpiryStatus(value, warnDays)`.
  - Badge variant/label come from the existing `DOCUMENT_STATUS_BADGE_VARIANT` / `DOCUMENT_STATUS_LABEL` maps in `src/lib/constants/documents-ui.ts` — no new status vocabulary.
- Empty date fields show no badge (status `"none"`), same as today's saved-row rendering.
- Non-date columns (text, number) show their typed value as plain text in the preview, no badge.
- An entirely empty form (dialog just opened) shows the preview card with all fields blank and no badges — not hidden — so the panel's presence doesn't jump/layout-shift as the user starts typing.

## Data/props threading

`AddDocRowDialog` currently receives `columns: DocColumn[]` only. To compute preview status it additionally needs:
- `ageColumn: string | null` (already exists on `DocPartition.ageColumn`)
- `warnDays: number` (already exists as a prop on `DocumentsTable`, already threaded to `DocumentsTableToolbar`'s sibling usages)

Both are threaded through the existing prop chain `DocumentsTable` → `DocumentsTableToolbar` → `AddDocRowDialog`, the same shape as the existing `columns`/`partitionId` threading — no new context, no new global state.

## Non-goals

- No change to `addDocRow` server action, validation, or submit behavior — this is presentational only.
- No change to the Manage Columns/Manage Partitions dialogs or the shared `Dialog` primitive defaults.
- No change to the read/edit-mode row rendering in the table itself (Phase 2/3 territory, already shipped).
- The preview does not persist or write anything — it is discarded on cancel/close exactly like form values are today (`buildEmptyValues` reset on close, unchanged).

## Testing

- `add-doc-row-dialog.test.tsx` gains cases for: preview panel renders one line per column; typing a date into an expiry column shows the matching badge (expired/warning/ok/none) using a fixed/mocked "today" the same way `document-cell.test.tsx` already handles date-relative assertions; typing into the age column uses `bucketVehicleAgeStatus` instead of `bucketExpiryStatus` when `ageColumn` matches; non-date columns show plain text with no badge.
- Existing tests for submit/cancel/error-toast behavior are unaffected (no change to submit logic) but must still pass since the component's JSX structure changes.
- `documents-table-toolbar.test.tsx` and `documents-table.test.tsx` call sites that render `AddDocRowDialog` transitively need `ageColumn`/`warnDays` threaded through their fixtures — existing fixtures already define `ageColumn` on partition objects (used elsewhere), so this is a prop-passing update, not new test fixture data.

## Files touched (expected)

- `src/components/documents/add-doc-row-dialog.tsx` (rewrite)
- `src/components/documents/add-doc-row-dialog.test.tsx` (extend)
- `src/components/documents/documents-table-toolbar.tsx` (thread `ageColumn`, `warnDays`)
- `src/components/documents/documents-table-toolbar.test.tsx` (extend fixtures)
- `src/components/documents/documents-table.tsx` (pass `ageColumn`, `warnDays` to toolbar)
- `src/components/documents/documents-table.test.tsx` (fixture updates only, if needed)

This is a single, bounded phase — one component's structural rewrite plus prop threading through two already-related files. Fits in one implementation session.
