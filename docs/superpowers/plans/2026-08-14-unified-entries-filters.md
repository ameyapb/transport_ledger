# Unified Entries Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Entries toolbar's Payment/Toll status pills and the "More filters" column-filter-builder disclosure panel with a single "Filters" button that opens a popover listing every filterable field at once, grouped like the existing "Columns" popover.

**Architecture:** A new `FiltersPopover` component (structurally modeled on `ColumnVisibilityPopover`) renders one control per `EXPORT_COLUMNS` entry (except `sr_no`), grouped by `ColumnGroup`, each control live-updating a single `ColumnFilter[]` array. `EntriesToolbar` drops its separate payment/toll props and renders `FiltersPopover` plus a chip row for active filters. `entries-page-client.tsx` drops its separate `paymentStatusFilter`/`tollStatusFilter` state and the `statusColumnFilters` merge step, since Payment/Toll now live directly in the single `columnFilters` array.

**Tech Stack:** Next.js App Router, React, TypeScript, existing shadcn/ui primitives (`Popover`, `Select`, `Input`, `Button`), Vitest + Testing Library.

## Global Constraints

- All money/amount fields are out of scope for this change (no arithmetic touched).
- No new dependencies — reuse `Popover`, `Select`, `Input`, `Button` from `src/components/ui/*`, matching `ColumnVisibilityPopover`'s existing pattern of plain `Input` + local-state filtering (no `Command` component).
- No magic strings/numbers — reuse existing constants (`BILLING_STATUS`, `ENTRIES_FILTER_STATUS_OPTIONS` equivalents, `COLUMN_GROUP`, `COLUMN_GROUP_LABEL`) rather than inlining new literals.
- Enum filter options stay at Paid/Partial/Pending + "Any" (unset) — `BILLING_STATUS.NOT_APPLICABLE` is not offered, matching current pill behavior.
- Every new module/component gets tests in the same change; run the full suite before considering the change complete.
- No comments restating what code does; only comment non-obvious constraints.

---

## File Structure

- **Create** `src/components/entries/filters-popover.tsx` — new component, one row per filterable field, grouped like Columns popover, live-updates `columnFilters`.
- **Create** `src/components/entries/filters-popover.test.tsx` — tests for the new component.
- **Create** `src/components/entries/active-filter-chips.tsx` — extracted chip-row component (currently inline JSX in `entries-toolbar.tsx`), reused so `entries-toolbar.tsx` stays focused on layout.
- **Create** `src/components/entries/active-filter-chips.test.tsx` — tests for the chip row.
- **Modify** `src/components/entries/entries-toolbar.tsx` — remove Payment/Toll `Select` pills, remove the "More filters" disclosure builder, render `FiltersPopover` + `ActiveFilterChips`.
- **Modify** `src/components/entries/entries-toolbar.test.tsx` — remove obsolete pill/builder tests, add coverage for the new toolbar shape.
- **Modify** `src/app/(shell)/entries/entries-page-client.tsx` — remove `paymentStatusFilter`/`tollStatusFilter` state and the `statusColumnFilters` merge; `columnFilters` becomes the single source of truth passed to `filterEntries`.
- **Modify** `src/lib/constants/entries-filter.ts` — remove `COLUMN_FILTER_EXCLUDED_KEYS` (nothing is excluded from the unified popover) and its now-unused disclosure-panel-specific labels; add labels needed by the new popover (title, clear-all, field-search placeholder, "Any" option label).

No changes to `src/lib/entries/filter-entries.ts` (matching logic already handles all enum filters uniformly) or `src/lib/constants/export-columns.ts` (groups already exist).

---

### Task 1: Add popover-only constants and remove obsolete builder constants

**Files:**
- Modify: `src/lib/constants/entries-filter.ts`

**Interfaces:**
- Produces: `FILTERS_POPOVER_TITLE: string`, `FILTERS_POPOVER_CLEAR_ALL_LABEL: string`, `FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER: string`, `FILTERS_POPOVER_TRIGGER_LABEL: string`, `FILTER_ENUM_ANY_LABEL: string`, `FILTER_ENUM_ANY_VALUE: "" ` (empty string sentinel for "unset"), `ACTIVE_FILTER_REMOVE_LABEL: string` (renamed from `COLUMN_FILTER_REMOVE_LABEL`).

- [x] **Step 1: Remove the column-filter-builder-only constants**

In `src/lib/constants/entries-filter.ts`, delete these (no longer used once the disclosure panel is gone):

```ts
export const COLUMN_FILTER_ADD_LABEL = "Filter by column";
export const COLUMN_FILTER_DISCLOSURE_LABEL = "More filters";
export const COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER = "Choose a column";
export const COLUMN_FILTER_VALUE_PLACEHOLDER = "Value";
export const COLUMN_FILTER_APPLY_LABEL = "Add filter";
export const COLUMN_FILTER_EXCLUDED_KEYS: ExportColumnKey[] = ["sr_no", "payment_status", "toll_status"];
```

Keep `COLUMN_FILTER_REMOVE_LABEL` but rename it to `ACTIVE_FILTER_REMOVE_LABEL` (it now labels the remove button on chips rendered by the new `ActiveFilterChips` component, not the old builder):

```ts
export const ACTIVE_FILTER_REMOVE_LABEL = "Remove filter";
```

- [x] **Step 2: Add the new popover constants**

Add below `COLUMNS_POPOVER_SEARCH_PLACEHOLDER` (keep the same naming convention as the Columns popover constants). The enum dropdowns reuse the existing `ENTRIES_FILTER_STATUS_OPTIONS` list (`all`/`paid`/`partial`/`pending`, with `all` rendering as "All") from the same file, so no separate "Any" constant is needed:

```ts
export const FILTERS_POPOVER_TRIGGER_LABEL = "Filters";
export const FILTERS_POPOVER_TITLE = "Filters";
export const FILTERS_POPOVER_CLEAR_ALL_LABEL = "Clear all";
export const FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER = "Filter fields...";
```

- [x] **Step 3: Verify the file compiles**

Run: `npx tsc --noEmit`
Expected: errors only in files that reference the deleted constants (`entries-toolbar.tsx`) — those are fixed in Task 3. No errors in `entries-filter.ts` itself.

- [x] **Step 4: Commit**

```bash
git add src/lib/constants/entries-filter.ts
git commit -m "refactor: swap column-filter-builder constants for unified filters popover constants"
```

---

### Task 2: Build `FiltersPopover`

**Files:**
- Create: `src/components/entries/filters-popover.tsx`
- Test: `src/components/entries/filters-popover.test.tsx`

**Interfaces:**
- Consumes: `EXPORT_COLUMNS`, `COLUMN_GROUP_LABEL`, `type ColumnGroup`, `type ExportColumnKey`, `type ExportColumnDefinition` from `@/lib/constants/export-columns`; `type ColumnFilter`, `type ColumnFilterDateRangeValue` from `@/lib/entries/filter-entries`; `ENTRIES_FILTER_STATUS_OPTIONS`, `ENTRIES_STATUS_FILTER_ALL` from `@/lib/entries/filter-entries` and `@/lib/constants/entries-filter`; `FILTERS_POPOVER_*` constants from Task 1; `Popover`, `PopoverContent`, `PopoverTrigger` from `@/components/ui/popover`; `Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue` from `@/components/ui/select`; `Input` from `@/components/ui/input`; `Button` from `@/components/ui/button`.
- Produces: `FiltersPopover` component with props `{ columnFilters: ColumnFilter[]; onColumnFiltersChange: (filters: ColumnFilter[]) => void }`. Later tasks (`entries-toolbar.tsx`) import this and pass `columnFilters`/`onColumnFiltersChange` straight through from their own same-named props.

- [x] **Step 1: Write the failing tests**

Create `src/components/entries/filters-popover.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FiltersPopover } from "./filters-popover";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

function renderPopover(overrides: Partial<React.ComponentProps<typeof FiltersPopover>> = {}) {
  const props = {
    columnFilters: [] as ColumnFilter[],
    onColumnFiltersChange: vi.fn(),
    ...overrides,
  };
  render(<FiltersPopover {...props} />);
  return props;
}

describe("FiltersPopover", () => {
  it("renders a Filters trigger with no count badge when no filters are active", () => {
    renderPopover();

    const trigger = screen.getByRole("button", { name: "Filters" });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByText(/^\d+$/)).not.toBeInTheDocument();
  });

  it("shows a count badge matching the number of active filters", () => {
    renderPopover({
      columnFilters: [
        { columnKey: "vehicle_no", type: "text", value: "123" },
        { columnKey: "payment_status", type: "enum", value: "paid" },
      ],
    });

    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("opens to show every filterable field grouped by column group, including Payment and Toll Status", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(screen.getByText("Identity")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Toll")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Vehicle No" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Payment Status" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Toll Status" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "SR No" })).not.toBeInTheDocument();
  });

  it("calls onColumnFiltersChange with a new text filter as soon as a text field is typed into", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Vehicle No" }), "1");

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "vehicle_no", type: "text", value: "1" },
    ]);
  });

  it("calls onColumnFiltersChange with an enum filter as soon as a status dropdown is changed", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("combobox", { name: "Payment Status" }));
    await user.click(screen.getByRole("option", { name: "Paid" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "payment_status", type: "enum", value: "paid" },
    ]);
  });

  it("removes the filter when the enum dropdown is set back to Any", async () => {
    const user = userEvent.setup();
    const props = renderPopover({
      columnFilters: [{ columnKey: "payment_status", type: "enum", value: "paid" }],
    });

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("combobox", { name: "Payment Status" }));
    await user.click(screen.getByRole("option", { name: "All" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });

  it("updates a date-range filter when the From input changes", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByLabelText("Date of Loading from"), "2026-01-01");

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-01-01", to: undefined } },
    ]);
  });

  it("filters the visible fields by the field-search box", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByPlaceholderText("Filter fields..."), "Vehicle No");

    expect(screen.getByRole("textbox", { name: "Vehicle No" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Company Name" })).not.toBeInTheDocument();
  });

  it("clears every filter when Clear all is clicked", async () => {
    const user = userEvent.setup();
    const props = renderPopover({
      columnFilters: [{ columnKey: "vehicle_no", type: "text", value: "123" }],
    });

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("button", { name: "Clear all" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });

  it("disables Clear all when there are no active filters", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(screen.getByRole("button", { name: "Clear all" })).toBeDisabled();
  });
});
```

- [x] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/entries/filters-popover.test.tsx`
Expected: FAIL — `filters-popover.tsx` does not exist yet.

- [x] **Step 3: Implement `FiltersPopover`**

Create `src/components/entries/filters-popover.tsx`:

```tsx
"use client";

import { useMemo, useState } from "react";
import { Filter as FilterIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  COLUMN_GROUP_LABEL,
  EXPORT_COLUMNS,
  type ColumnGroup,
  type ExportColumnDefinition,
  type ExportColumnKey,
} from "@/lib/constants/export-columns";
import {
  ENTRIES_FILTER_STATUS_OPTIONS,
  FILTERS_POPOVER_CLEAR_ALL_LABEL,
  FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER,
  FILTERS_POPOVER_TITLE,
  FILTERS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/entries-filter";
import { ENTRIES_STATUS_FILTER_ALL, type ColumnFilter, type ColumnFilterDateRangeValue } from "@/lib/entries/filter-entries";

const FILTERABLE_COLUMNS = EXPORT_COLUMNS.filter((column) => column.key !== "sr_no");

const GROUPS_IN_DISPLAY_ORDER: ColumnGroup[] = Array.from(new Set(FILTERABLE_COLUMNS.map((c) => c.group)));

function groupFilterableColumns(
  columns: ExportColumnDefinition[],
): { group: ColumnGroup; columns: ExportColumnDefinition[] }[] {
  return GROUPS_IN_DISPLAY_ORDER.map((group) => ({
    group,
    columns: columns.filter((column) => column.group === group),
  })).filter((entry) => entry.columns.length > 0);
}

type FiltersPopoverProps = {
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

export function FiltersPopover({ columnFilters, onColumnFiltersChange }: FiltersPopoverProps) {
  const [fieldSearch, setFieldSearch] = useState("");

  const visibleColumns = useMemo(() => {
    const query = fieldSearch.trim().toLowerCase();
    if (!query) return FILTERABLE_COLUMNS;
    return FILTERABLE_COLUMNS.filter((column) => column.label.toLowerCase().includes(query));
  }, [fieldSearch]);

  const columnGroups = useMemo(() => groupFilterableColumns(visibleColumns), [visibleColumns]);

  function findFilter(columnKey: ExportColumnKey): ColumnFilter | undefined {
    return columnFilters.find((filter) => filter.columnKey === columnKey);
  }

  function setTextFilter(columnKey: ExportColumnKey, value: string) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (value.trim().length === 0) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "text", value }]);
  }

  function setEnumFilter(columnKey: ExportColumnKey, value: string) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (value === ENTRIES_STATUS_FILTER_ALL) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "enum", value }]);
  }

  function setDateRangeFilter(columnKey: ExportColumnKey, range: ColumnFilterDateRangeValue) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (!range.from && !range.to) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "date-range", value: range }]);
  }

  const activeFilterCount = columnFilters.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          <FilterIcon className="size-3.5" />
          {FILTERS_POPOVER_TRIGGER_LABEL}
          {activeFilterCount > 0 && (
            <span className="flex size-4 items-center justify-center rounded-full bg-primary font-mono text-[10px] font-semibold text-primary-foreground">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[28.75rem] gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
          <span className="text-[13px] font-semibold">{FILTERS_POPOVER_TITLE}</span>
          <button
            type="button"
            disabled={activeFilterCount === 0}
            className="text-[11px] font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
            onClick={() => onColumnFiltersChange([])}
          >
            {FILTERS_POPOVER_CLEAR_ALL_LABEL}
          </button>
        </div>

        <div className="border-b border-border px-4 py-2.5">
          <Input
            value={fieldSearch}
            onChange={(event) => setFieldSearch(event.target.value)}
            placeholder={FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER}
            aria-label={FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER}
            className="h-7 text-xs"
          />
        </div>

        <div className="max-h-[24rem] overflow-y-auto px-4 py-3">
          {columnGroups.map(({ group, columns }) => (
            <div key={group}>
              <div className="flex items-center gap-2 pb-1.5 pt-3 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-primary first:pt-0">
                {COLUMN_GROUP_LABEL[group]}
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
              {columns.map((column) => (
                <div key={column.key} className="flex items-center gap-2.5 py-1">
                  <span className="w-29.5 shrink-0 truncate text-[12px] text-muted-foreground">{column.label}</span>
                  {column.filterType === "text" && (
                    <Input
                      value={(findFilter(column.key)?.value as string) ?? ""}
                      onChange={(event) => setTextFilter(column.key, event.target.value)}
                      aria-label={column.label}
                      className="h-7 flex-1 text-xs"
                    />
                  )}
                  {column.filterType === "enum" && (
                    <Select
                      value={(findFilter(column.key)?.value as string) ?? ENTRIES_STATUS_FILTER_ALL}
                      onValueChange={(value) => setEnumFilter(column.key, value)}
                    >
                      <SelectTrigger aria-label={column.label} className="h-7 flex-1 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {column.filterType === "date-range" && (
                    <div className="flex flex-1 gap-1.5">
                      <Label htmlFor={`${column.key}-from`} className="sr-only">
                        {`${column.label} from`}
                      </Label>
                      <Input
                        id={`${column.key}-from`}
                        type="date"
                        value={(findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.from ?? ""}
                        onChange={(event) =>
                          setDateRangeFilter(column.key, {
                            from: event.target.value || undefined,
                            to: (findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.to,
                          })
                        }
                        className="h-7 flex-1 text-xs"
                      />
                      <Label htmlFor={`${column.key}-to`} className="sr-only">
                        {`${column.label} to`}
                      </Label>
                      <Input
                        id={`${column.key}-to`}
                        type="date"
                        value={(findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.to ?? ""}
                        onChange={(event) =>
                          setDateRangeFilter(column.key, {
                            from: (findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.from,
                            to: event.target.value || undefined,
                          })
                        }
                        className="h-7 flex-1 text-xs"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [x] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/entries/filters-popover.test.tsx`
Expected: PASS for all cases. If the "Payment Status" combobox test fails because `SelectValue` doesn't render the label text needed for the accessible name lookup used elsewhere, check `column-visibility-popover.tsx`'s own `Select` usage in `entries-toolbar.tsx` for the exact `aria-label` wiring pattern already proven to work with Radix `SelectTrigger`.

- [x] **Step 5: Commit**

```bash
git add src/components/entries/filters-popover.tsx src/components/entries/filters-popover.test.tsx
git commit -m "feat: add unified FiltersPopover component"
```

---

### Task 3: Extract `ActiveFilterChips` and wire both into `EntriesToolbar`

**Files:**
- Create: `src/components/entries/active-filter-chips.tsx`
- Test: `src/components/entries/active-filter-chips.test.tsx`
- Modify: `src/components/entries/entries-toolbar.tsx`
- Modify: `src/components/entries/entries-toolbar.test.tsx`

**Interfaces:**
- Consumes: `type ColumnFilter` from `@/lib/entries/filter-entries`; `EXPORT_COLUMNS` from `@/lib/constants/export-columns`; `ENTRIES_FILTER_STATUS_OPTIONS` and `ACTIVE_FILTER_REMOVE_LABEL` from `@/lib/constants/entries-filter`; `Badge` from `@/components/ui/badge`; `X` icon from `lucide-react`; `FiltersPopover` from Task 2.
- Produces: `ActiveFilterChips` component with props `{ columnFilters: ColumnFilter[]; onColumnFiltersChange: (filters: ColumnFilter[]) => void }` and exported helper `describeColumnFilter(filter: ColumnFilter): string` (moved from `entries-toolbar.tsx`, same signature/behavior as today). `EntriesToolbar`'s new prop shape: drops `paymentStatus`, `onPaymentStatusChange`, `tollStatus`, `onTollStatusChange`; keeps `search`, `onSearchChange`, `rowDensity`, `onRowDensityChange`, `isExportFilterActive`, `onClearExportFilter`, `visibleColumnKeys`, `onVisibleColumnKeysChange`, `columnFilters`, `onColumnFiltersChange`.

- [x] **Step 1: Write the failing test for `ActiveFilterChips`**

Create `src/components/entries/active-filter-chips.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActiveFilterChips, describeColumnFilter } from "./active-filter-chips";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

describe("describeColumnFilter", () => {
  it("describes a text filter as 'Label: value'", () => {
    expect(describeColumnFilter({ columnKey: "driver_name", type: "text", value: "Ram" })).toBe("Driver: Ram");
  });

  it("describes an enum filter using the status label", () => {
    expect(describeColumnFilter({ columnKey: "payment_status", type: "enum", value: "paid" })).toBe(
      "Payment Status: Paid",
    );
  });

  it("describes a date-range filter with both bounds", () => {
    expect(
      describeColumnFilter({
        columnKey: "date_of_loading",
        type: "date-range",
        value: { from: "2026-01-01", to: "2026-01-31" },
      }),
    ).toBe("Date of Loading: 2026-01-01 to 2026-01-31");
  });
});

describe("ActiveFilterChips", () => {
  it("renders nothing when there are no active filters", () => {
    const { container } = render(<ActiveFilterChips columnFilters={[]} onColumnFiltersChange={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a chip per active filter and removes it on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const filters: ColumnFilter[] = [
      { columnKey: "driver_name", type: "text", value: "Ram" },
      { columnKey: "payment_status", type: "enum", value: "paid" },
    ];
    render(<ActiveFilterChips columnFilters={filters} onColumnFiltersChange={onChange} />);

    expect(screen.getByText(/Driver: Ram/)).toBeInTheDocument();
    expect(screen.getByText(/Payment Status: Paid/)).toBeInTheDocument();

    const removeButtons = screen.getAllByRole("button", { name: "Remove filter" });
    await user.click(removeButtons[0]);

    expect(onChange).toHaveBeenCalledWith([filters[1]]);
  });
});
```

- [x] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/entries/active-filter-chips.test.tsx`
Expected: FAIL — `active-filter-chips.tsx` does not exist yet.

- [x] **Step 3: Implement `ActiveFilterChips`**

Create `src/components/entries/active-filter-chips.tsx` (this is `describeColumnFilter` plus the chip-rendering JSX, moved verbatim out of `entries-toolbar.tsx:66-84,349-365`):

```tsx
"use client";

import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { ACTIVE_FILTER_REMOVE_LABEL, ENTRIES_FILTER_STATUS_OPTIONS } from "@/lib/constants/entries-filter";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

export function describeColumnFilter(filter: ColumnFilter): string {
  const column = EXPORT_COLUMNS.find((candidate) => candidate.key === filter.columnKey);
  const label = column?.label ?? filter.columnKey;

  if (filter.type === "date-range" && typeof filter.value === "object") {
    const { from, to } = filter.value;
    if (from && to) return `${label}: ${from} to ${to}`;
    if (from) return `${label}: from ${from}`;
    if (to) return `${label}: to ${to}`;
    return label;
  }

  if (filter.type === "enum" && typeof filter.value === "string") {
    const enumLabel = ENTRIES_FILTER_STATUS_OPTIONS.find((option) => option.value === filter.value)?.label;
    return `${label}: ${enumLabel ?? filter.value}`;
  }

  return `${label}: ${filter.value}`;
}

type ActiveFilterChipsProps = {
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

export function ActiveFilterChips({ columnFilters, onColumnFiltersChange }: ActiveFilterChipsProps) {
  if (columnFilters.length === 0) return null;

  function removeFilter(index: number) {
    onColumnFiltersChange(columnFilters.filter((_, existingIndex) => existingIndex !== index));
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {columnFilters.map((filter, index) => (
        <Badge key={`${filter.columnKey}-${index}`} variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
          {describeColumnFilter(filter)}
          <button
            type="button"
            aria-label={ACTIVE_FILTER_REMOVE_LABEL}
            onClick={() => removeFilter(index)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </Badge>
      ))}
    </div>
  );
}
```

- [x] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/entries/active-filter-chips.test.tsx`
Expected: PASS.

- [x] **Step 5: Commit the extraction**

```bash
git add src/components/entries/active-filter-chips.tsx src/components/entries/active-filter-chips.test.tsx
git commit -m "refactor: extract ActiveFilterChips and describeColumnFilter from EntriesToolbar"
```

- [x] **Step 6: Rewrite `entries-toolbar.test.tsx` for the new toolbar shape**

Replace the full contents of `src/components/entries/entries-toolbar.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesToolbar } from "./entries-toolbar";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
import { TABLE_ROW_DENSITY } from "@/lib/constants/table-density";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";

function renderToolbar(overrides: Partial<React.ComponentProps<typeof EntriesToolbar>> = {}) {
  const props = {
    search: "",
    onSearchChange: vi.fn(),
    rowDensity: TABLE_ROW_DENSITY.COMFORTABLE,
    onRowDensityChange: vi.fn(),
    isExportFilterActive: false,
    onClearExportFilter: vi.fn(),
    visibleColumnKeys: DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
    onVisibleColumnKeysChange: vi.fn(),
    columnFilters: [] as ColumnFilter[],
    onColumnFiltersChange: vi.fn(),
    ...overrides,
  };
  render(<EntriesToolbar {...props} />);
  return props;
}

describe("EntriesToolbar", () => {
  it("renders a search input showing the current search value", () => {
    renderToolbar({ search: "MH01" });

    expect(screen.getByRole("textbox", { name: /search/i })).toHaveValue("MH01");
  });

  it("calls onSearchChange as the user types", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "a");

    expect(props.onSearchChange).toHaveBeenCalledWith("a");
  });

  it("marks the current row density option as pressed", () => {
    renderToolbar({ rowDensity: TABLE_ROW_DENSITY.COMPACT });

    expect(screen.getByRole("button", { name: /^compact density$/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^comfortable density$/i })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /^ultra-compact density$/i })).toHaveAttribute("aria-pressed", "false");
  });

  it("calls onRowDensityChange with the clicked density option", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.click(screen.getByRole("button", { name: /ultra-compact density/i }));

    expect(props.onRowDensityChange).toHaveBeenCalledWith(TABLE_ROW_DENSITY.ULTRA_COMPACT);
  });

  it("hides the export filter indicator when no export filter is active", () => {
    renderToolbar({ isExportFilterActive: false });

    expect(screen.queryByText("Export filter active")).not.toBeInTheDocument();
  });

  it("shows the export filter indicator when an export filter is active", () => {
    renderToolbar({ isExportFilterActive: true });

    expect(screen.getByText("Export filter active")).toBeInTheDocument();
  });

  it("calls onClearExportFilter when the indicator's clear button is clicked", async () => {
    const user = userEvent.setup();
    const props = renderToolbar({ isExportFilterActive: true });

    await user.click(screen.getByRole("button", { name: /clear export filter/i }));

    expect(props.onClearExportFilter).toHaveBeenCalledTimes(1);
  });
});

describe("EntriesToolbar column visibility", () => {
  it("renders a Columns trigger that opens the column visibility popover", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "Columns" }));

    expect(screen.getByText("Visible columns")).toBeInTheDocument();
  });
});

describe("EntriesToolbar unified filters", () => {
  it("renders a Filters trigger that opens the filters popover", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(screen.getByText("Identity")).toBeInTheDocument();
  });

  it("calls onColumnFiltersChange when a field inside the filters popover is edited", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Vehicle No" }), "1");

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "vehicle_no", type: "text", value: "1" },
    ]);
  });

  it("renders an existing column filter as a removable chip and calls onColumnFiltersChange without it on remove", async () => {
    const user = userEvent.setup();
    const existingFilter: ColumnFilter = { columnKey: "driver_name", type: "text", value: "Ram" };
    const props = renderToolbar({ columnFilters: [existingFilter] });

    expect(screen.getByText(/Driver: Ram/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove filter" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });

  it("does not render standalone Payment Status or Toll Status pills outside the popover", () => {
    renderToolbar();

    expect(screen.queryByRole("combobox", { name: /^payment status$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /^toll status$/i })).not.toBeInTheDocument();
  });
});
```

- [x] **Step 7: Run the toolbar test to verify it fails**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: FAIL — `entries-toolbar.tsx` still has the old props/pills/builder.

- [x] **Step 8: Rewrite `entries-toolbar.tsx`**

Replace the full contents of `src/components/entries/entries-toolbar.tsx`:

```tsx
"use client";

import { Filter, Search, Rows3, Rows4, AlignJustify, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ENTRIES_SEARCH_PLACEHOLDER, EXPORT_FILTER_ACTIVE_LABEL, EXPORT_FILTER_CLEAR_LABEL } from "@/lib/constants/entries-filter";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_LABEL, type TableRowDensity } from "@/lib/constants/table-density";
import { type ExportColumnKey } from "@/lib/constants/export-columns";
import { cn } from "@/lib/utils";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
import { PanelSectionCard } from "./panel-section-card";
import { ColumnVisibilityPopover } from "./column-visibility-popover";
import { FiltersPopover } from "./filters-popover";
import { ActiveFilterChips } from "./active-filter-chips";

type EntriesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  rowDensity: TableRowDensity;
  onRowDensityChange: (value: TableRowDensity) => void;
  isExportFilterActive: boolean;
  onClearExportFilter: () => void;
  visibleColumnKeys: ExportColumnKey[];
  onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void;
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

const DENSITY_OPTIONS: { value: TableRowDensity; Icon: typeof Rows3 }[] = [
  { value: TABLE_ROW_DENSITY.COMFORTABLE, Icon: Rows3 },
  { value: TABLE_ROW_DENSITY.COMPACT, Icon: Rows4 },
  { value: TABLE_ROW_DENSITY.ULTRA_COMPACT, Icon: AlignJustify },
];

export function EntriesToolbar({
  search,
  onSearchChange,
  rowDensity,
  onRowDensityChange,
  isExportFilterActive,
  onClearExportFilter,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  columnFilters,
  onColumnFiltersChange,
}: EntriesToolbarProps) {
  return (
    <PanelSectionCard icon={Filter} title="Filter entries">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 p-3.5">
        {isExportFilterActive && (
          <Badge variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
            {EXPORT_FILTER_ACTIVE_LABEL}
            <button
              type="button"
              aria-label={EXPORT_FILTER_CLEAR_LABEL}
              onClick={onClearExportFilter}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          </Badge>
        )}

        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Label htmlFor="entries-search" className="sr-only">
            Search
          </Label>
          <Input
            id="entries-search"
            aria-label="Search"
            placeholder={ENTRIES_SEARCH_PLACEHOLDER}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-10 border-transparent bg-muted pl-9.5 text-[13.5px] shadow-none focus-visible:border-ring focus-visible:bg-background"
          />
        </div>

        <FiltersPopover columnFilters={columnFilters} onColumnFiltersChange={onColumnFiltersChange} />

        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden items-center gap-0.5 rounded-full bg-muted p-0.5 sm:flex" role="group" aria-label="Row density">
            {DENSITY_OPTIONS.map(({ value, Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={TABLE_ROW_DENSITY_LABEL[value]}
                aria-pressed={rowDensity === value}
                onClick={() => onRowDensityChange(value)}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full transition-colors",
                  rowDensity === value
                    ? "bg-background text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.75" />
              </button>
            ))}
          </div>

          <div className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />

          <ColumnVisibilityPopover
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={onVisibleColumnKeysChange}
          />
        </div>
      </div>

      {columnFilters.length > 0 && (
        <div className="border-t border-border p-3">
          <ActiveFilterChips columnFilters={columnFilters} onColumnFiltersChange={onColumnFiltersChange} />
        </div>
      )}
    </PanelSectionCard>
  );
}
```

- [x] **Step 9: Run the toolbar test to verify it passes**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: PASS for all cases.

- [x] **Step 10: Commit**

```bash
git add src/components/entries/entries-toolbar.tsx src/components/entries/entries-toolbar.test.tsx
git commit -m "feat: replace payment/toll pills and column-filter builder with unified FiltersPopover in EntriesToolbar"
```

---

### Task 4: Wire `entries-page-client.tsx` to the single `columnFilters` array

**Files:**
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`

**Interfaces:**
- Consumes: `EntriesToolbar`'s new prop shape from Task 3 (no `paymentStatus`/`tollStatus` props).
- Produces: no new exports; internal state shape change only.

- [x] **Step 1: Remove the separate payment/toll status state and merge step**

In `src/app/(shell)/entries/entries-page-client.tsx`, delete lines 68-73 (`paymentStatusFilter`/`tollStatusFilter` `useState` declarations) and lines 85-94 (the `statusColumnFilters` `useMemo`). Rename `genericColumnFilters`/`setGenericColumnFilters` (line 83) to `columnFilters`/`setColumnFilters` since it's no longer "generic" relative to a separate status filter — it's the only filter array now:

```ts
const [columnFilters, setColumnFilters] = useState<ColumnFilter[]>([]);
```

- [x] **Step 2: Update `filteredShipments` to use `columnFilters` directly**

Replace the `filteredShipments` `useMemo` (lines 96-106):

```ts
const filteredShipments = useMemo(
  () =>
    filterEntries(initialShipments, {
      search,
      columnFilters,
      dateFrom: exportFilters.dateFrom,
      dateTo: exportFilters.dateTo,
      vehicleNo: exportFilters.vehicleNo,
    }),
  [initialShipments, search, columnFilters, exportFilters],
);
```

- [x] **Step 3: Remove the now-unused `EntriesStatusFilterValue`/`ENTRIES_STATUS_FILTER_ALL` import**

In the import from `@/lib/entries/filter-entries` (lines 24-29), drop `ENTRIES_STATUS_FILTER_ALL` and `type EntriesStatusFilterValue` — neither is referenced anywhere else in this file after Step 1:

```ts
import { filterEntries, type ColumnFilter } from "@/lib/entries/filter-entries";
```

- [x] **Step 4: Update the `EntriesToolbar` usage**

Replace the `EntriesToolbar` JSX block (lines 224-239) to drop the four removed props and use the renamed state:

```tsx
<EntriesToolbar
  search={search}
  onSearchChange={setSearch}
  rowDensity={rowDensity}
  onRowDensityChange={setRowDensity}
  isExportFilterActive={isExportFilterActive}
  onClearExportFilter={clearExportFilter}
  visibleColumnKeys={visibleColumnKeys}
  onVisibleColumnKeysChange={setVisibleColumnKeys}
  columnFilters={columnFilters}
  onColumnFiltersChange={setColumnFilters}
/>
```

- [x] **Step 5: Type-check the whole project**

Run: `npx tsc --noEmit`
Expected: no errors. This confirms no other file still references the removed `paymentStatus`/`tollStatus` props or `COLUMN_FILTER_EXCLUDED_KEYS`/builder constants from Task 1.

- [x] **Step 6: Run the full test suite**

Run: `npx vitest run`
Expected: all tests PASS, including `entries-page-client` tests if any exist (check for `entries-page-client.test.tsx`; if present, it likely doesn't reference the removed props directly since it renders through `EntriesToolbar`, but confirm no failures).

- [x] **Step 7: Commit**

```bash
git add "src/app/(shell)/entries/entries-page-client.tsx"
git commit -m "refactor: drive entries filtering off a single columnFilters array instead of separate payment/toll state"
```

---

### Task 5: Manual verification in the browser

**Files:** none (verification only).

- [x] **Step 1: Start the dev server**

Run: `npm run dev`

- [x] **Step 2: Navigate to the Entries page and open the Filters popover**

Confirm:
- The toolbar shows a "Filters" button (no separate Payment/Toll pills, no "More filters" button).
- Clicking "Filters" opens a popover with fields grouped under Identity / Route & Cargo / Quantity & Rate / Billing / Toll / Payment headers, matching the Columns popover's grouping visually.
- Payment Status and Toll Status appear as dropdown rows inside the popover, not as separate pills.

- [x] **Step 3: Verify live-update behavior**

Type into the Vehicle No field inside the popover and confirm the table filters immediately without needing to click an Apply button. Change the Payment Status dropdown to "Paid" and confirm the table updates immediately.

- [x] **Step 4: Verify chips and Clear all**

Confirm active filters appear as removable chips below the toolbar row. Click a chip's remove button and confirm the filter clears and the table updates. Reopen the popover with 2+ filters active, click "Clear all," and confirm every chip disappears and the table shows all rows again.

- [x] **Step 5: Verify the field-search box inside the popover**

Type a partial field name (e.g. "toll") into the popover's field-search box and confirm only Toll-group fields (and any other field whose label contains "toll") remain visible.

- [x] **Step 6: Check for console errors**

Open the browser devtools console and confirm no errors or warnings were introduced by this change.

If any step fails, stop and report the exact failure before proceeding — do not mark this task complete on a partial pass.

---

## Self-Review Notes

- **Spec coverage:** Toolbar changes (pill removal, Filters button + badge, chip row) → Task 3. Popover structure (header, clear-all, field search, grouped fields, per-type controls, live-update) → Task 2. Data model changes (props removed, `COLUMN_FILTER_EXCLUDED_KEYS` removed, state merged) → Tasks 1 and 4. Out-of-scope items (export filter badge, `filter-entries.ts`, `export-columns.ts`, `ColumnVisibilityPopover` itself) are explicitly left untouched in every task. Testing requirements from the spec are covered by Tasks 2, 3, and 4's test steps.
- **Placeholder scan:** No TBD/TODO markers; every step has literal code or an exact command.
- **Type consistency:** `ColumnFilter`, `ColumnFilterDateRangeValue`, `ExportColumnKey`, `ExportColumnDefinition`, `ColumnGroup` are used with identical names/shapes across Tasks 2-4, matching their existing definitions in `export-columns.ts` and `filter-entries.ts`. `FiltersPopover` and `ActiveFilterChips` prop names (`columnFilters`, `onColumnFiltersChange`) match `EntriesToolbar`'s own prop names so they pass straight through without renaming at each layer.
