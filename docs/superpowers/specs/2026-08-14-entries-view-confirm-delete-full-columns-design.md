# Entries: View Action, Confirm-Delete, Full Column Visibility & Generic Filtering

**Date:** 2026-08-14
**Source:** Client bug/feature request log, `docs/bug_reports/Dagdu Sheth App - Bug and Feature Requests.docx` (BR-1, BR-2)
**Status:** Approved design, ready for implementation plan

## Background

The client submitted two requests against the Entries page (Daily Loading view):

- **BR-1**: Add a View action to the Actions column; require confirmation before any delete, app-wide; require a password before delete executes; soft-delete to Trash; require a second, separate password to open Trash / permanently delete from Trash.
- **BR-2**: Show every field from the underlying record as a column on Daily Loading (not just the current 7); keep the Dashboard's entry table minimal/unchanged; extend filtering to any column, not just Payment Status / Toll Status.

Research into the current codebase surfaced that real Supabase Auth with Admin-only role-gating (Phase 2, complete) already authorizes every existing delete action, and the roadmap's Phase 6 (Trash, not yet built) already commits to unifying on that same role check rather than the POC's split Delete-PIN/Trash-PIN. The client confirmed passwords are unnecessary given real user accounts already exist ("we have user ids for that"), so this design implements the safety/UX parts of BR-1 (confirm dialog, View action) without any password layer, and leaves the Trash restore/purge UI itself as Phase 6 work, with a roadmap note recording the retention decision (manual purge only, no auto-expiry) so it isn't lost before Phase 6 starts.

## Part A — Confirm-Delete Dialog + View Action

### A.1 Confirm-Delete Dialog

No `AlertDialog`-style confirmation component exists in the codebase today (`src/components/ui/` has only the shadcn primitives listed above — no confirm variant). Add the shadcn `alert-dialog` primitive (`src/components/ui/alert-dialog.tsx`, standard shadcn/ui component already part of the adopted design system, not a new external dependency) and build one reusable `ConfirmDeleteDialog` component (`src/components/shared/confirm-delete-dialog.tsx`) that:

- Takes `open`, `onOpenChange`, `onConfirm`, and a `description` string prop (so callers customize the message, e.g. "Are you sure you want to delete this entry?" vs. "...this value?").
- Shows Cancel / Delete buttons; Delete triggers `onConfirm` then closes.
- Has no knowledge of what it's deleting — purely a confirmation primitive, reusable across the app.

Wire it into both existing delete sites:

- **Entries row delete** (`src/components/entries/entries-table.tsx:152-164` Trash2 icon, currently calling `handleDelete` directly in `entries-page-client.tsx:148-157`): clicking the icon now opens `ConfirmDeleteDialog`; only on confirm does `deleteShipment(id)` fire.
- **Settings config-list value delete** (`src/components/settings/config-list-editor.tsx:116-124`, `handleDelete` at line 48-57): same pattern, confirming before `deleteConfigValue(table, id)` fires.

No password step. No changes to `delete-shipment.ts` / `config-list.ts` server actions — they already check `hasRole(profile, [USER_ROLE_ADMIN])` before soft-deleting, which remains the sole authorization gate.

Future delete sites (Documents, Statement of Bills / Bills in Phase 5, Trash's permanent-delete in Phase 6) must reuse `ConfirmDeleteDialog` rather than introducing a new confirmation pattern — noted here so Phase 5/6 implementers pick it up.

### A.2 View Action

Add a `readOnly` boolean prop to `EntryFormDialog` (`src/components/entries/entry-form-dialog.tsx`):

- When `readOnly` is true: all form inputs render disabled, the Save button is omitted, and the footer shows a single Close button in place of Save/Cancel.
- Field layout and values are otherwise identical to the edit form — no separate read-only component, no duplicated field list to maintain.

Add a third icon (`Eye`, from `lucide-react`, matching the existing `Pencil`/`Trash2` icons) to the Actions column in `EntriesTable` (`entries-table.tsx:136-167`), gated by a new `canView` prop (default true for any authenticated role, since viewing is not privileged the way edit/delete are). Clicking it opens `EntryFormDialog` with `readOnly` set, via a new `onViewRow` handler wired the same way `onRowClick`/edit currently is in `entries-page-client.tsx`.

Row-click behavior is unchanged for now (still opens edit, for roles allowed to edit) — this is a net-new icon, not a change to existing click behavior. Adjusting row-click semantics for the read-only `USER_ROLE_OTHER` role is a separate, already-flagged concern (`docs/superpowers/specs/2026-08-12-phase2-auth-and-roles-design.md`) and out of scope here, though this `readOnly` mode is exactly what that future work would reuse.

### A.3 Trash / roadmap note

Trash (`src/app/(shell)/trash/page.tsx`) remains the Phase 6 stub — restore, permanent delete, and cascade rules are a larger unit of work with their own open questions and are not part of this change. Append a short note to `docs/implementation-roadmap.md` Phase 6 section recording: retention is manual-purge-only (no auto-expiry), consistent with `docs/manifest-ledger-spec.md`'s stated intent, and confirmed by the client — so this decision is captured before Phase 6 implementation begins.

## Part B — Full Column Visibility & Generic Filtering

### B.1 Column-config-driven table

`EntriesTable` (`src/components/entries/entries-table.tsx`) currently hardcodes 7 `<TableHead>`/`<TableCell>` pairs plus a fixed `<colgroup>`. Refactor it to render from a column list, reusing `EXPORT_COLUMNS` (`src/lib/constants/export-columns.ts`) as the single source of truth for the full 31-field key/label/field mapping already used by Export — no duplicated column metadata.

- `EntriesTable` accepts a `visibleColumnKeys: ExportColumnKey[]` prop. It maps `visibleColumnKeys` to `EXPORT_COLUMNS` entries to build headers and cells dynamically, reading each row's value via `field`.
- The Actions column (View/Edit/Delete) stays a fixed trailing column, not part of the configurable set.
- The `<Table>` wrapper gets horizontal-scroll (`overflow-x-auto` container) since the full 31-column state is wide.
- Route (`loaded_from` → `loaded_to`) stays a display-only convenience: it remains available as a merged pseudo-column option for common use, while `loaded_from`/`loaded_to` are also individually selectable via the full field list, matching how `EXPORT_COLUMNS` already lists them separately.

### B.2 Column visibility picker

Adapt the existing checkbox-grid pattern from `ExportColumnsDialog` (`src/components/entries/export-columns-dialog.tsx:259-325` — Select All / Clear All, "X of Y selected" counter, searchable grid) into a lighter-weight `ColumnVisibilityPopover` (`src/components/entries/column-visibility-popover.tsx`) using the existing `Popover` primitive rather than a full `Dialog`, since this is a quick toggle rather than an export configuration step. Reuses `EXPORT_COLUMNS` for the same key/label list — one column metadata source feeds both Export and on-screen visibility.

- Trigger: a "Columns" button in `EntriesToolbar`, opening the popover.
- Selection persists to `localStorage` (key e.g. `entries-visible-columns`) via a small `useLocalStorageState`-style hook (check for an existing local-storage hook in `src/lib/hooks/` first before adding one, per DRY — extract if a second consumer would otherwise duplicate it).
- Default (first visit, nothing in `localStorage`): today's current 7 columns (`vehicle_no`, `date_of_loading`, `loaded_from`, `loaded_to`, `vehicle_qnt`, `bill_amount`, `payment_status`, `toll_status`), so existing users see no unannounced change until they opt into more columns.

### B.3 Dashboard stays minimal

`dashboard-recent-entries.tsx` (currently hardcoding `canDelete={false}` and reusing `EntriesTable`) passes an explicit fixed `visibleColumnKeys` prop (the same current 7-column default) and does **not** read from `localStorage` or accept a picker — Dashboard's column set is pinned regardless of what a user has customized on the Entries page itself.

### B.4 Generic per-column filtering

Refactor `EntriesFilterCriteria` (`src/lib/entries/filter-entries.ts:21-28`) from named ad-hoc fields into a structure that scales to arbitrary columns:

```ts
type ColumnFilterType = "text" | "enum" | "date-range";

type ColumnFilter = {
  columnKey: ExportColumnKey;
  type: ColumnFilterType;
  value: string | { from?: string; to?: string };
};

type EntriesFilterCriteria = {
  search: string;
  columnFilters: ColumnFilter[]; // replaces ad-hoc paymentStatus/tollStatus/dateFrom/etc.
};
```

- Each `ExportColumnDefinition` (in `export-columns.ts`) gains a `filterType: ColumnFilterType` so the UI knows what input to render per column (text-contains for free-text fields like company/driver/product; enum dropdown for status-bucketed fields — reusing `bucketBillingStatus`/`BILLING_STATUS` for Payment/Toll/Challan/Toll Payment Status; date-range for date fields).
- `filterEntries()` composes `matchesSearch` (unchanged) with a loop over `columnFilters`, dispatching per `type`.
- **UI**: `EntriesToolbar` gets a "Filter by column" control — pick a column from a dropdown, a second type-appropriate input appears, applied filters show as removable chips/badges (consistent with existing badge usage in the codebase). The current Payment Status and Toll Status `Select` dropdowns remain as-is (they're just pre-wired shortcuts that produce the same `ColumnFilter` entries the generic mechanism would) — no regression in the two filters users already rely on today.
- Free-text Search box is unchanged and remains the fast path for the 9 fields it already covers.

### B.5 Testing

- Unit tests for the refactored `filterEntries()` covering: existing payment/toll status behavior (regression), a new text-contains column filter, a new date-range column filter, and combined filters.
- Component test (or existing test pattern in the repo, whichever is used) for `EntriesTable` rendering with a reduced vs. full `visibleColumnKeys` set, and for `ConfirmDeleteDialog` blocking deletion until confirmed.
- Manual verification in-browser: Dashboard's entries table renders unaffected after toggling columns on the Entries page.

## Out of scope

- Any password/PIN mechanism (explicitly declined by client — real Supabase Auth + Admin role already gates delete).
- Trash restore/permanent-delete UI (remains Phase 6; only a retention-policy note is appended to the roadmap here).
- Changing row-click behavior or the read-only rendering for `USER_ROLE_OTHER` (separate, already-tracked Phase 2 follow-up).
- Column visibility syncing across devices (per-browser `localStorage` only, per client decision).
