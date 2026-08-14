# Unified Entries Filters

## Problem

The Entries toolbar currently has three separate filter mechanisms: a Payment Status pill, a Toll Status pill, and a "More filters" disclosure panel that builds one column filter at a time (choose a column from a dropdown, then choose/type a value, then click "Add filter"). The disclosure panel renders as a full-width inline bar and looks like a raw, unstyled form — it doesn't match the rest of the polished entries page.

## Goal

Replace all three with a single "Filters" button that opens a popover listing every filterable field at once, grouped the same way the existing "Columns" popover already groups fields. No more picking a column before you can filter on it.

## Design

### Toolbar changes

- Remove the Payment Status `Select` pill and the Toll Status `Select` pill.
- Remove the "More filters" disclosure button and its inline builder panel entirely.
- Add a "Filters" button, styled like the existing "Columns" button, showing a count badge (same visual treatment as the current "More filters" count badge) when one or more filters are active.
- Active filters render as removable chips in a row below the main toolbar row (reusing the existing chip markup and `describeColumnFilter` logic), so filters are visible and clearable without reopening the popover.

### Filters popover

Modeled structurally on `ColumnVisibilityPopover`:

- Header: "Filters" title + "Clear all" (disabled/no-op when no filters are active).
- A field search box (same pattern as the Columns popover's "Filter columns...") to jump to a field by name.
- Body: every entry in `EXPORT_COLUMNS` except `sr_no`, grouped by `ColumnGroup` in the same display order the Columns popover uses, each field rendered inline as a row with its control:
  - `text` filterType → text input, contains-match (existing `matchesTextFilter`).
  - `enum` filterType (`payment_status`, `toll_status`, `toll_payment_status`, `challan_status`) → `Select` dropdown with the existing `BILLING_STATUS` (Paid/Partial/Pending) options plus an "Any" unset state.
  - `date-range` filterType → two date inputs (From/To), same as today.
- Every control live-updates the table on change. No Apply/Cancel step, no separate "Add filter" action — this matches how the Payment/Toll pills already behave today.
- Popover closes on outside click / Escape, same as the Columns popover.

### Data model

- `EntriesToolbar`'s `paymentStatus` / `onPaymentStatusChange` / `tollStatus` / `onTollStatusChange` props are removed. Payment and Toll become ordinary entries in `columnFilters` (`type: "enum"`), same as Challan Status and Toll Payment Status already are.
- `entries-page-client.tsx` (and any other caller) is updated to stop threading separate payment/toll status state and instead read those two values out of `columnFilters` wherever they're needed (e.g. for the shipment-list query, if it currently branches on the separate props).
- `COLUMN_FILTER_EXCLUDED_KEYS` in `entries-filter.ts` is removed — no field is excluded from the filter UI anymore.
- `filterEntries` / `matchesColumnFilter` in `filter-entries.ts` require no changes: they already treat all enum filters uniformly via `matchesEnumFilter` regardless of which column they're attached to.

### Out of scope

- The `isExportFilterActive` / `onClearExportFilter` badge (a separate shipment date/vehicle filter passed in from another page context) is untouched — it remains its own badge in the toolbar.
- No changes to `filter-entries.ts` matching logic, `export-columns.ts` group definitions, or the `ColumnVisibilityPopover` component itself (only used as a structural reference).

## Testing

- Update `entries-toolbar.test.tsx`: cover the Filters popover rendering all groups/fields, live-update behavior per filter type, "Clear all," field search, and chip removal. Remove now-obsolete tests for the Payment/Toll pills and the old column-filter builder (add-filter flow, column select, remove-filter).
- No changes needed to `filter-entries.test.ts` (if it exists) since the underlying matching logic is unchanged.
- Run the full test suite before considering the change complete.
