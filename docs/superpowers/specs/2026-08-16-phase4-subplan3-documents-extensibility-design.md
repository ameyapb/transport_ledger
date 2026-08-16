# Phase 4 Sub-plan 3 — Documents Extensibility (Add Row / Add Column / Add Partition)

**Status:** Approved, ready for planning.

## Goal

Let Admin/User roles extend the Documents tab live, with no schema migration: add a row to a partition, add a column to a partition, add an entirely new partition, and (Admin only) soft-delete a row. Matches roadmap Phase 4 sub-plan 3 and spec §7.3/§7.5.

## Scope

In scope: Add Row, Add Column, Add Partition, role-gated soft-delete for doc rows.

Out of scope: column delete/rename, partition delete/rename, restore UI for trashed doc rows (no Trash view exists yet — see Roadmap Note below), reordering columns/partitions beyond append-at-end.

## Permissions

Add Row / Add Column / Add Partition require `[ADMIN, USER]` — matches the existing `DOC_CELL_EDIT_ALLOWED_ROLES` used for cell edits and the current RLS policies (`doc_partitions`/`doc_columns`/`doc_rows` already allow insert/update for admin+user). No new RLS policies are needed for these three actions.

Delete Row requires `[ADMIN]` only, matching the roadmap note and the existing `deleteShipment` precedent (role-checked in the app layer; no `delete` RLS policy exists or is needed, since delete is implemented as `update({deleted_at})`).

`documents/page.tsx` computes a second boolean, `isAdmin = hasRole(profile, [USER_ROLE_ADMIN])`, alongside the existing `editable`, and threads it down to `DocumentsTable` to gate the delete-row affordance. Every action independently re-checks its own role requirement server-side (defense in depth, matching the existing pattern).

## Data layer

No schema changes. All four operations use the existing `doc_partitions`/`doc_columns`/`doc_rows` tables and existing RLS.

### Key slugification

New helper: `src/lib/documents/slugify-column-key.ts`

```ts
export function slugifyColumnKey(label: string): string
```

Converts a free-text label into a camelCase key, matching the casing convention already used by every seeded column (`registrationNo`, `expiryDate`, `dateOfCommencement`, ...): split the trimmed label on runs of non-alphanumeric characters, lowercase the first word, capitalize the first letter of each subsequent word, join with no separator. If the result is empty (label had no alphanumeric content), the caller treats this as a validation failure — never reaches the DB.

### Duplicate key check

Given a `partitionId` and a candidate `key`, query `doc_columns` for an active (`deleted_at is null`) row with that exact `partition_id` + `key`. Mirrors the existing `isConfigValueTaken` pattern from `src/lib/supabase/queries/config-lists.ts`. Because `doc_columns_partition_key_active_unique_idx` is a case-sensitive partial unique index and camelCase keys are case-sensitive by construction, this is an exact-match check, not `ilike`.

### Sort order assignment

For both Add Column and Add Partition, `sort_order` for the new row is computed server-side in the action as `max(sort_order) + 1` over the relevant active siblings (existing active columns in that partition, or existing active partitions respectively) — never client-supplied. `sort_order` carries no uniqueness constraint, so a rare concurrent-add collision in value is harmless; ordering just becomes a tie broken by insertion order.

## Server actions

Four new files under `src/lib/actions/`, each following the exact shape already established by `update-doc-cell.ts`: role-check via `getCurrentProfile()` + `hasRole()` → validate → Supabase call → structured JSON log line via `console.log`/`console.error` (action label, actor id, relevant ids, timestamp) → typed `{success: true, ...} | {success: false, error: string}` result.

### `addDocColumn({ partitionId, label, type })` — `src/lib/actions/add-doc-column.ts`

1. Role-gate `[ADMIN, USER]`.
2. Trim `label`; reject blank with a validation error.
3. `type` must be one of `text`/`number`/`date` (already a DB check constraint; validated in the action too for a clean error message instead of a raw Postgres error).
4. `slugifyColumnKey(label)` → `key`; reject if empty.
5. Duplicate check (above); reject with `"A column named "{label}" already exists in this partition."` if taken.
6. Compute next `sort_order`.
7. Insert into `doc_columns`.
8. No backfill of existing rows needed — `DocumentCell` already falls back to `row.values[column.key] ?? ""` for a key absent from a row's jsonb blob.
9. Return `{success: true, columnId}` on success.

### `addDocRow({ partitionId })` — `src/lib/actions/add-doc-row.ts`

1. Role-gate `[ADMIN, USER]`.
2. Insert into `doc_rows` with `values: {}`, `ignore_age: false` (column default).
3. Return `{success: true, rowId}` on success.

No form, no fields — matches the POC's "+ Add Row" immediate-action UX. New row sorts to the bottom (existing row order is `created_at` ascending).

### `addDocPartition({ name })` — `src/lib/actions/add-doc-partition.ts`

1. Role-gate `[ADMIN, USER]`.
2. Trim `name`; reject blank.
3. Compute next `sort_order` across active partitions.
4. Insert into `doc_partitions` with `age_column: null`.
5. In the same action, insert one `doc_columns` row for the new partition: `{ key: "name", label: "Name", type: "text", sort_order: 0 }` — every new partition starts with exactly this one column, per spec §7.3.
6. Return `{success: true, partitionId}` on success. If the column insert fails after the partition insert succeeds, log the partial state clearly (this is a two-step write, not wrapped in a DB transaction since Supabase's JS client doesn't expose multi-statement transactions directly — acceptable here because a partition with zero columns is a harmless, immediately-visible, fixable state, not silent data loss).

### `deleteDocRow({ rowId })` — `src/lib/actions/delete-doc-row.ts`

1. Role-gate `[ADMIN]` only.
2. `update({deleted_at: new Date().toISOString()})` on `doc_rows` where `id = rowId`.
3. Return `{success: true}` on success. Mirrors `deleteShipment` exactly.

## UI

### Add Column — inline expand-in-place

A "+ Add Column" button in `DocumentsTable`'s toolbar (new toolbar row above the table, only rendered when `editable`). Clicking toggles an inline form: label `Input`, type `Select` (Text/Number/Date), Add/Cancel buttons — directly in place, not a modal or popover, matching the POC's actual UX intent and staying lighter-weight than a `Dialog` for a 2-field form. On submit: call the action, `toast.success`/`toast.error` based on result, `router.refresh()` on success, collapse the form back to the button.

### Add Row — single button, immediate action

A "+ Add Row" button alongside "+ Add Column" in the same toolbar, only rendered when `editable`. No confirmation, no form. On click: call the action, toast, `router.refresh()` on success.

### Add Partition — inline expand-in-place below the tab list

A "+ Add Partition" control below `TabsList` in `DocumentsPageClient`, only rendered when `editable`. Same inline-expand pattern as Add Column (name `Input` + Create/Cancel). On success: toast, `router.refresh()`, and set `activePartitionId` to the newly created partition's id (returned from the action) so the user lands on the partition they just created.

### Delete Row — trailing icon button + existing confirm dialog

A trailing delete icon-button per row in `DocumentsTable`, rendered only when `isAdmin`. Clicking opens the existing `ConfirmDeleteDialog` (`src/components/shared/confirm-delete-dialog.tsx`) with a description built from the existing `resolveRowLabel` helper, e.g. `Delete "MH-12-AB-1234"? This row will be soft-deleted.` (no mention of Trash in the copy, since no Trash UI exists yet to actually recover it from — see Roadmap Note). Confirming calls `deleteDocRow`, toasts, `router.refresh()` on success.

### Refetch strategy

All four mutations call `router.refresh()` on success instead of manual client-state patching or a full `window.location.reload()`. `getDocPartitionsWithData()` is already a single server-side fetch feeding the whole page tree top-down as props, so `router.refresh()` re-runs that server fetch and re-renders with fresh data while preserving client state (like `activePartitionId`) elsewhere in the tree — the idiomatic App Router mechanism, and a deliberate improvement over the `/settings` config-list-editor's full-page-reload precedent.

## Roadmap note

Phase 4 sub-plan 3 makes Documents rows soft-deletable (`deleted_at`) before Phase 6 (unified Trash) exists. This isn't a scope change — spec §8.1 always intended `doc` rows as a third Trash source alongside `shipment` and `statement` — but it means real soft-deleted doc rows will exist in the DB before there's any UI to see or restore them, the same situation Phase 1 already created for trashed shipments. Add a line to the Phase 6 section of the roadmap noting this explicitly so Trash's initial build accounts for data that already exists, not just the shape of a future source.

## Testing

Each new server action gets colocated tests (mirroring `update-doc-cell.ts`'s test coverage): role-gate rejection for disallowed roles, validation failures (blank label/name, invalid type, duplicate key), and success path. `slugifyColumnKey` gets its own unit tests covering multi-word labels, punctuation, numbers, and the empty-result edge case. New UI pieces (toolbar buttons, inline forms, delete icon + confirm flow) get React Testing Library tests for role-gated visibility and the interaction flow, following the existing `documents-table.test.tsx`/`document-cell.test.tsx` patterns.
