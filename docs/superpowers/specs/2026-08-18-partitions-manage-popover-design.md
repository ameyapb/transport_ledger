# Partitions Manage Popover — Design

## Problem

The Documents tab sidebar shows two always-visible, full-width rows below the partition list: `+ Add Partition` and `Manage Partitions`. The table toolbar's `Columns` control already consolidates the equivalent add/manage actions for columns into a single popover (`DocColumnVisibilityPopover`). The partition controls should follow the same pattern for visual and interaction consistency.

## Approach

Replace the two standalone sidebar controls with a single popover component, `PartitionsManagePopover`, modeled directly on `DocColumnVisibilityPopover`'s add/manage split.

- **Trigger**: one small `outline` button below the partition `TabsList`, labeled `+ Partition` with a `Plus` icon. Rendered when `editable || isAdmin` (matches current combined visibility of the two controls it replaces). Rendered as nothing when neither is true.
- **Popover content**:
  - Inline "add partition" row at the top — `Input` (name) + `Create` button. Only rendered when `editable`. Behavior unchanged from today's `AddDocPartitionControl`: calls `addDocPartition`, shows toast on success/error, calls `router.refresh()`, calls `onCreated(partitionId)` to switch the active tab, resets the input.
  - Border-separated footer action, `Manage Partitions`, only rendered when `isAdmin`. Clicking it closes the popover and opens the existing `ManageEntitiesDialog` (unchanged — still rendered and owned by `DocumentsPageClient`, opened via the same callback pattern already in place).
- If `editable` is false and `isAdmin` is false, the trigger itself does not render (nothing to do inside the popover).

## Files touched

1. **New** `src/components/documents/partitions-manage-popover.tsx` — the popover component described above.
2. **New** `src/components/documents/partitions-manage-popover.test.tsx` — mirrors `doc-column-visibility-popover.test.tsx`: open popover, submit add-partition form (success + error toast paths), click Manage Partitions triggers the callback, trigger hidden when neither `editable` nor `isAdmin`.
3. `src/components/documents/documents-page-client.tsx` — replace the `AddDocPartitionControl` + `Button` (Manage Partitions) pair with `<PartitionsManagePopover />`. `ManageEntitiesDialog` stays exactly as-is, still owned by this component, opened via the popover's `onManageColumnsClick`-equivalent callback.
4. **Delete** `src/components/documents/add-doc-partition-control.tsx` and `src/components/documents/add-doc-partition-control.test.tsx` — logic is folded into the new popover; grep confirms no other references.
5. `src/lib/constants/documents.ts` — add `DOC_PARTITIONS_POPOVER_TRIGGER_LABEL = "+ Partition"`. Reuse existing `DOC_MANAGE_PARTITIONS_BUTTON_LABEL` and `DOC_MANAGE_PARTITIONS_DIALOG_TITLE`.
6. `src/components/documents/documents-page-client.test.tsx` — update assertions/queries that reference the old two-control layout to the new popover trigger + popover-internal actions.

## Out of scope

- No change to `ManageEntitiesDialog` (soft-delete list) behavior or appearance.
- No change to partition creation/validation logic (`addDocPartition` action untouched).
- No change to the Columns popover itself — this is a parallel, not a shared, component (partitions and columns have different data shapes and callbacks; a shared generic popover is not justified by two call sites with only structural similarity).
