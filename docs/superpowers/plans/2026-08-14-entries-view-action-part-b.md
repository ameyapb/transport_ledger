# Entries: Full Column Visibility & Generic Filtering (Part B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every field on a shipment record visible as an optional column on the Entries (Daily Loading) table, with a persisted column picker, while keeping the Dashboard's entry table pinned to its current 7 columns; and extend filtering from the two hardcoded status dropdowns to any column via a generic filter mechanism.

**Architecture:** `EXPORT_COLUMNS` (`src/lib/constants/export-columns.ts`) becomes the single source of truth for both column metadata (key/label/field, already used by Export) and a new per-column `filterType`. `EntriesTable` is refactored from 7 hardcoded `<TableHead>`/`<TableCell>` pairs to a data-driven render over a `visibleColumnKeys` prop. A new `ColumnVisibilityPopover` (adapting the existing `ExportColumnsDialog` checkbox-grid pattern into a `Popover`) lets users toggle columns, persisted per-browser via a new `useLocalStorageState` hook. `EntriesFilterCriteria` moves from named ad-hoc fields (`paymentStatus`, `tollStatus`, `dateFrom`, `dateTo`) to a `columnFilters: ColumnFilter[]` array that `filterEntries()` dispatches over generically by `type` (`text` | `enum` | `date-range`), while the two existing Payment/Toll Status `Select` dropdowns keep their current UI and just produce `ColumnFilter` entries under the hood — no regression in the two filters already in use.

**Tech Stack:** Next.js App Router, React, TypeScript, existing shadcn/ui `Popover`/`Checkbox`/`Badge`/`Select`/`Input` primitives, Vitest + Testing Library (existing test setup), no new dependencies.

## Global Constraints

- No new external dependencies — everything here is built from primitives already in `src/components/ui/`.
- `EXPORT_COLUMNS` in `src/lib/constants/export-columns.ts` remains the single source of truth for column key/label/field mapping — do not duplicate that list anywhere (per `docs/superpowers/specs/2026-08-14-entries-view-confirm-delete-full-columns-design.md` B.1).
- No magic strings/numbers — every literal that carries meaning (localStorage key, default column set, filter type discriminants) lives in a named constant.
- Long, self-explanatory names; no abbreviations.
- Dashboard's entries table (`dashboard-recent-entries.tsx`) must keep exactly its current 7-column view regardless of what a user customizes on the Entries page — it does not read `localStorage` and has no picker (spec B.3).
- Column visibility is per-browser `localStorage` only — no cross-device sync (spec, Out of scope).
- Every new module/function gets a test in the same change; run the full suite before considering any task done.
- Keep business logic (filter dispatch, column metadata) out of presentational components.

---

## File Structure

- **Modify** `src/lib/constants/export-columns.ts` — add `ColumnFilterType` union and `filterType` field per column.
- **Modify** `src/lib/constants/export-columns.test.ts` — cover the new `filterType` assignment.
- **Create** `src/lib/hooks/use-local-storage-state.ts` — generic localStorage-backed `useState` replacement.
- **Create** `src/lib/hooks/use-local-storage-state.test.ts` — unit tests for the hook.
- **Modify** `src/lib/entries/filter-entries.ts` — replace ad-hoc `EntriesFilterCriteria` fields with `columnFilters: ColumnFilter[]`; generic dispatch in `filterEntries()`.
- **Modify** `src/lib/entries/filter-entries.test.ts` — regression + new column-filter-type tests.
- **Modify** `src/lib/constants/entries-filter.ts` — add helpers/constants for building the Payment/Toll Status `ColumnFilter` shortcuts, plus new UI copy constants for the generic filter control and column popover.
- **Create** `src/components/entries/column-visibility-popover.tsx` — the "Columns" trigger + popover with the Select All/Clear All/search checkbox grid, backed by `useLocalStorageState`.
- **Create** `src/components/entries/column-visibility-popover.test.tsx` — component tests.
- **Modify** `src/components/entries/entries-table.tsx` — accept `visibleColumnKeys: ExportColumnKey[]`, render headers/cells from `EXPORT_COLUMNS`, keep Actions column fixed and trailing, wrap in horizontal-scroll container, support the merged "Route" pseudo-column.
- **Modify** `src/components/entries/entries-table.test.tsx` — cover reduced vs. full `visibleColumnKeys`, Route merge behavior.
- **Modify** `src/components/entries/entries-toolbar.tsx` — add the "Columns" trigger and the generic "Filter by column" control (dropdown to pick a column, type-appropriate input, removable chips), keep existing Payment/Toll Status selects.
- **Modify** `src/components/entries/entries-toolbar.test.tsx` — cover the new controls.
- **Modify** `src/app/(shell)/entries/entries-page-client.tsx` — own `visibleColumnKeys` state (from the popover via `useLocalStorageState`), own `columnFilters` state, wire into `EntriesTable`/`EntriesToolbar`/`filterEntries`.
- **Modify** `src/app/(shell)/entries/entries-page-client.test.tsx` — cover the new wiring if that file has existing coverage patterns to extend.
- **Modify** `src/components/dashboard/dashboard-recent-entries.tsx` — pass an explicit fixed `visibleColumnKeys` (today's 7 columns), no popover, no localStorage.

---

### Task 1: Add `filterType` to `EXPORT_COLUMNS`

**Files:**
- Modify: `src/lib/constants/export-columns.ts`
- Test: `src/lib/constants/export-columns.test.ts`

**Interfaces:**
- Produces: `ColumnFilterType` union (`"text" | "enum" | "date-range"`), exported from `export-columns.ts`. `ExportColumnDefinition` gains `filterType: ColumnFilterType`. Later tasks (`filter-entries.ts`, `entries-toolbar.tsx`) import `ColumnFilterType` from this file — it is the canonical location since it's a property of column metadata.

The four status fields (`challan_status`, `toll_status`, `toll_payment_status`, `payment_status`) use `bucketBillingStatus`/`BILLING_STATUS` bucketing today (see `src/lib/constants/status.ts`) — those get `filterType: "enum"`. The one date field (`date_of_loading`) gets `filterType: "date-range"`. Every other field (including `sr_no`, which is a computed row index, not a real filterable field, but still needs a `filterType` to satisfy the type) gets `filterType: "text"`.

- [ ] **Step 1: Write the failing test**

Add to `src/lib/constants/export-columns.test.ts`:

```ts
import { BILLING_STATUS_FILTER_COLUMN_KEYS, DATE_RANGE_FILTER_COLUMN_KEYS } from "@/lib/constants/entries-filter";

describe("EXPORT_COLUMNS filterType", () => {
  it("marks the four status columns as enum filters", () => {
    const enumKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "enum").map((c) => c.key);
    expect(enumKeys.sort()).toEqual(
      ["challan_status", "payment_status", "toll_payment_status", "toll_status"].sort(),
    );
  });

  it("marks date_of_loading as a date-range filter", () => {
    const dateKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "date-range").map((c) => c.key);
    expect(dateKeys).toEqual(["date_of_loading"]);
  });

  it("marks every other column as a text filter", () => {
    const textKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "text").map((c) => c.key);
    expect(textKeys).toHaveLength(31 - 4 - 1);
  });
});
```

Remove the unused import line above (`BILLING_STATUS_FILTER_COLUMN_KEYS`, `DATE_RANGE_FILTER_COLUMN_KEYS`) — it was listed only to show what NOT to add; the actual test file must only import from `./export-columns`. Use this version instead:

```ts
describe("EXPORT_COLUMNS filterType", () => {
  it("marks the four status columns as enum filters", () => {
    const enumKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "enum").map((c) => c.key);
    expect(enumKeys.sort()).toEqual(
      ["challan_status", "payment_status", "toll_payment_status", "toll_status"].sort(),
    );
  });

  it("marks date_of_loading as a date-range filter", () => {
    const dateKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "date-range").map((c) => c.key);
    expect(dateKeys).toEqual(["date_of_loading"]);
  });

  it("marks every other column as a text filter", () => {
    const textKeys = EXPORT_COLUMNS.filter((c) => c.filterType === "text").map((c) => c.key);
    expect(textKeys).toHaveLength(31 - 4 - 1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/constants/export-columns.test.ts`
Expected: FAIL — `filterType` is `undefined`, not `"enum"`/`"date-range"`/`"text"`.

- [ ] **Step 3: Implement `filterType`**

In `src/lib/constants/export-columns.ts`, add the union type and extend `ExportColumnDefinition`:

```ts
export type ColumnFilterType = "text" | "enum" | "date-range";

export type ExportColumnDefinition = {
  key: ExportColumnKey;
  label: string;
  field: keyof ShipmentRow | "sr_no";
  filterType: ColumnFilterType;
};
```

Update every entry in `EXPORT_COLUMNS` to add `filterType`. The full updated array:

```ts
export const EXPORT_COLUMNS: ExportColumnDefinition[] = [
  { key: "sr_no", label: "SR No", field: "sr_no", filterType: "text" },
  { key: "company_name", label: "Company Name", field: "company_name", filterType: "text" },
  { key: "date_of_loading", label: "Date of Loading", field: "date_of_loading", filterType: "date-range" },
  { key: "vehicle_no", label: "Vehicle No", field: "vehicle_no", filterType: "text" },
  { key: "shipment_no", label: "Shipment No", field: "shipment_no", filterType: "text" },
  { key: "lr_no", label: "LR No", field: "lr_no", filterType: "text" },
  { key: "driver_name", label: "Driver", field: "driver_name", filterType: "text" },
  { key: "license_no", label: "License No", field: "license_no", filterType: "text" },
  { key: "loaded_from", label: "Loaded From", field: "loaded_from", filterType: "text" },
  { key: "loaded_to", label: "Loaded To", field: "loaded_to", filterType: "text" },
  { key: "product", label: "Product", field: "product", filterType: "text" },
  { key: "loading_party_name", label: "Loading Tender/Party Name", field: "loading_party_name", filterType: "text" },
  { key: "vehicle_qnt", label: "Vehicle Qty", field: "vehicle_qnt", filterType: "text" },
  { key: "rtkm", label: "RTKM", field: "rtkm", filterType: "text" },
  { key: "rate", label: "Rate", field: "rate", filterType: "text" },
  { key: "bill_amount", label: "Bill Amount", field: "bill_amount", filterType: "text" },
  { key: "short_qty", label: "Short Qty", field: "short_qty", filterType: "text" },
  { key: "shortage_rate", label: "Shortage Product Rate/ per litre or unit", field: "shortage_rate", filterType: "text" },
  { key: "short_amount", label: "Short Amount", field: "short_amount", filterType: "text" },
  { key: "challan_status", label: "Challan Status", field: "challan_status", filterType: "enum" },
  { key: "toll_status", label: "Toll Status", field: "toll_status", filterType: "enum" },
  { key: "toll_amount", label: "Fastag Toll Amount", field: "toll_amount", filterType: "text" },
  { key: "toll_payment_status", label: "Toll Payment Status", field: "toll_payment_status", filterType: "enum" },
  { key: "cash_toll", label: "Cash Toll Applicable", field: "cash_toll", filterType: "text" },
  { key: "cash_toll_received", label: "Cash Toll Received", field: "cash_toll_received", filterType: "text" },
  { key: "toll_short", label: "Toll Short", field: "toll_short", filterType: "text" },
  { key: "payment_status", label: "Payment Status", field: "payment_status", filterType: "enum" },
  { key: "payment_recd", label: "Trip Amount Received", field: "payment_recd", filterType: "text" },
  { key: "payment_details", label: "Payment Details (Bank & Date)", field: "payment_details", filterType: "text" },
  { key: "runsheet_payment_details", label: "Runsheet/ Bill No/ AP210", field: "runsheet_payment_details", filterType: "text" },
  { key: "entered_by", label: "Entry By", field: "entered_by", filterType: "text" },
];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/constants/export-columns.test.ts`
Expected: PASS (all tests, including the pre-existing 31-column and key-uniqueness tests, still pass).

- [ ] **Step 5: Commit**

```bash
git add src/lib/constants/export-columns.ts src/lib/constants/export-columns.test.ts
git commit -m "feat: add filterType metadata to EXPORT_COLUMNS"
```

---

### Task 2: `useLocalStorageState` hook

**Files:**
- Create: `src/lib/hooks/use-local-storage-state.ts`
- Test: `src/lib/hooks/use-local-storage-state.test.ts`

**Interfaces:**
- Produces: `useLocalStorageState<T>(key: string, defaultValue: T): [T, (value: T | ((current: T) => T)) => void]` — mirrors `useState`'s return shape so callers can swap it in directly. Reads `localStorage` lazily on mount (SSR-safe: returns `defaultValue` until mounted, since `EntriesPageClient`/`ColumnVisibilityPopover` are client components rendered after hydration, this avoids a hydration mismatch). Writes to `localStorage` synchronously on every state change, JSON-serialized. Malformed/missing localStorage values fall back to `defaultValue` silently (no throw).
- Consumed by: Task 5 (`ColumnVisibilityPopover`) with `key = ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY` (defined in Task 5's constants) and `defaultValue = DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS`.

- [ ] **Step 1: Write the failing test**

```ts
// src/lib/hooks/use-local-storage-state.test.ts
import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useLocalStorageState } from "./use-local-storage-state";

const TEST_KEY = "test-local-storage-state-key";

describe("useLocalStorageState", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns the default value when localStorage is empty", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a", "b"]));
    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("reads a previously stored value instead of the default", () => {
    window.localStorage.setItem(TEST_KEY, JSON.stringify(["x"]));
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a", "b"]));
    expect(result.current[0]).toEqual(["x"]);
  });

  it("persists updates to localStorage and re-renders with the new value", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));

    act(() => {
      result.current[1](["a", "b", "c"]);
    });

    expect(result.current[0]).toEqual(["a", "b", "c"]);
    expect(JSON.parse(window.localStorage.getItem(TEST_KEY)!)).toEqual(["a", "b", "c"]);
  });

  it("supports a functional updater like useState", () => {
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));

    act(() => {
      result.current[1]((current) => [...current, "b"]);
    });

    expect(result.current[0]).toEqual(["a", "b"]);
  });

  it("falls back to the default value when the stored value is malformed JSON", () => {
    window.localStorage.setItem(TEST_KEY, "{not-json");
    const { result } = renderHook(() => useLocalStorageState(TEST_KEY, ["a"]));
    expect(result.current[0]).toEqual(["a"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/hooks/use-local-storage-state.test.ts`
Expected: FAIL — module `./use-local-storage-state` does not exist.

- [ ] **Step 3: Write the implementation**

```ts
// src/lib/hooks/use-local-storage-state.ts
"use client";

import { useCallback, useState } from "react";

function readStoredValue<T>(key: string, defaultValue: T): T {
  if (typeof window === "undefined") return defaultValue;

  const raw = window.localStorage.getItem(key);
  if (raw === null) return defaultValue;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

export function useLocalStorageState<T>(
  key: string,
  defaultValue: T,
): [T, (value: T | ((current: T) => T)) => void] {
  const [value, setValue] = useState<T>(() => readStoredValue(key, defaultValue));

  const setPersistedValue = useCallback(
    (next: T | ((current: T) => T)) => {
      setValue((current) => {
        const resolved = next instanceof Function ? next(current) : next;
        window.localStorage.setItem(key, JSON.stringify(resolved));
        return resolved;
      });
    },
    [key],
  );

  return [value, setPersistedValue];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/hooks/use-local-storage-state.test.ts`
Expected: PASS (all 5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/hooks/use-local-storage-state.ts src/lib/hooks/use-local-storage-state.test.ts
git commit -m "feat: add useLocalStorageState hook"
```

---

### Task 3: Refactor `EntriesFilterCriteria` to generic `columnFilters`

**Files:**
- Modify: `src/lib/entries/filter-entries.ts`
- Test: `src/lib/entries/filter-entries.test.ts`

**Interfaces:**
- Consumes: `ExportColumnKey`, `EXPORT_COLUMNS`, `ColumnFilterType` from `@/lib/constants/export-columns` (Task 1); `bucketBillingStatus` from `@/lib/constants/status`; `matchesShipmentDateVehicleFilter` stays used only for the still-separate `vehicleNo` exact-match convenience (export filter), not folded into `columnFilters` — that filter belongs to the Export dialog's own filter bar (`ExportRowFilters`), untouched by this task.
- Produces: `ColumnFilter` type (`{ columnKey: ExportColumnKey; type: ColumnFilterType; value: string | { from?: string; to?: string } }`), `EntriesFilterCriteria` (now `{ search: string; columnFilters: ColumnFilter[] }`), `filterEntries(shipments, criteria)` — same signature shape, breaking change to `criteria`'s type. `ENTRIES_STATUS_FILTER_ALL` and `EntriesStatusFilterValue` stay exported unchanged (Task 4's Payment/Toll Status selects still speak this vocabulary; they get translated into `ColumnFilter` entries by the caller, not inside `filter-entries.ts`).
- Consumed by: Task 6 (`entries-toolbar.tsx`), Task 7 (`entries-page-client.tsx`), and their tests.

Note the date-range filter's field lookup: `date_of_loading` is the only `date-range` column today, so the loop can read `shipment.date_of_loading` generically via the column's `field`. Enum filters dispatch through `bucketBillingStatus` exactly as `matchesStatusFilter` did before. Text filters do a case-insensitive substring match against the field's stringified value.

- [ ] **Step 1: Write the failing tests**

Replace the entire contents of `src/lib/entries/filter-entries.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { filterEntries } from "./filter-entries";
import type { ColumnFilter } from "./filter-entries";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

function buildShipment(overrides: Partial<ShipmentRow>): ShipmentRow {
  return {
    id: "1",
    company_name: "SDC",
    date_of_loading: "2026-08-01",
    vehicle_no: "MH01AB1234",
    shipment_no: "SHP-1",
    lr_no: "LR-1",
    driver_name: "RAM KUMAR",
    license_no: "",
    loaded_from: "IOCL Trombay",
    loaded_to: "Pune",
    product: "Diesel",
    loading_party_name: "BPCL SP2 SGC",
    vehicle_qnt: 24,
    vehicle_qnt_unit: "KL",
    rtkm: 150,
    rate: 10,
    short_qty: 0,
    shortage_rate: 0,
    challan_status: "Pending",
    toll_status: "Payment Pending",
    toll_amount: 0,
    toll_payment_status: "Payment Pending",
    cash_toll: 0,
    cash_toll_received: 0,
    toll_short: 0,
    payment_status: "Payment Pending",
    payment_recd: 0,
    payment_details: "",
    runsheet_payment_details: "",
    entered_by: "Amit",
    license_pending: false,
    bill_amount: 1000,
    short_amount: 0,
    ...overrides,
  };
}

const noFilters = { search: "", columnFilters: [] as ColumnFilter[] };

describe("filterEntries", () => {
  it("returns all shipments when search is empty and there are no column filters", () => {
    const shipments = [buildShipment({ id: "1" }), buildShipment({ id: "2" })];

    expect(filterEntries(shipments, noFilters)).toHaveLength(2);
  });

  it("matches search case-insensitively against vehicle no", () => {
    const shipments = [buildShipment({ vehicle_no: "MH01AB1234" })];

    expect(filterEntries(shipments, { ...noFilters, search: "mh01ab" })).toHaveLength(1);
    expect(filterEntries(shipments, { ...noFilters, search: "zz99" })).toHaveLength(0);
  });

  it("matches search against loading party name", () => {
    const shipments = [
      buildShipment({ id: "1", loading_party_name: "BPCL SP2 SGC" }),
      buildShipment({ id: "2", loading_party_name: "IOCL SP1 Tender" }),
    ];

    expect(filterEntries(shipments, { ...noFilters, search: "bpcl sp2" })).toEqual([
      expect.objectContaining({ id: "1" }),
    ]);
  });

  it("filters 'Partial Paid' payment status into the Partial bucket via an enum column filter (fixes POC precedence bug)", () => {
    const shipments = [
      buildShipment({ id: "partial", payment_status: "Partial Paid" }),
      buildShipment({ id: "paid", payment_status: "Payment Received" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "payment_status", type: "enum", value: "partial" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("filters toll status using the same bucketing applied to toll_status", () => {
    const shipments = [
      buildShipment({ id: "partial", toll_status: "Partial Paid" }),
      buildShipment({ id: "pending", toll_status: "Payment Pending" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "toll_status", type: "enum", value: "partial" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "partial" })]);
  });

  it("combines search and multiple enum column filters with AND semantics", () => {
    const shipments = [
      buildShipment({ id: "match", vehicle_no: "MH01ZZ9999", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-vehicle", vehicle_no: "MH02AA0000", payment_status: "Partial Paid", toll_status: "Payment Pending" }),
      buildShipment({ id: "wrong-payment-status", vehicle_no: "MH01ZZ9999", payment_status: "Payment Received", toll_status: "Payment Pending" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "payment_status", type: "enum", value: "partial" },
      { columnKey: "toll_status", type: "enum", value: "pending" },
    ];

    const result = filterEntries(shipments, { search: "mh01zz", columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "match" })]);
  });

  it("applies a text-contains filter against a free-text column", () => {
    const shipments = [
      buildShipment({ id: "1", driver_name: "RAM KUMAR" }),
      buildShipment({ id: "2", driver_name: "SHYAM SINGH" }),
    ];
    const columnFilters: ColumnFilter[] = [{ columnKey: "driver_name", type: "text", value: "ram" }];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "1" })]);
  });

  it("applies an inclusive date-range filter on date_of_loading", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("applies a date-range filter with both from and to bounds", () => {
    const shipments = [
      buildShipment({ id: "1", date_of_loading: "2026-07-31" }),
      buildShipment({ id: "2", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "3", date_of_loading: "2026-08-20" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01", to: "2026-08-10" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "2" })]);
  });

  it("combines a text filter and a date-range filter with AND semantics", () => {
    const shipments = [
      buildShipment({ id: "match", product: "Diesel", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "wrong-product", product: "Petrol", date_of_loading: "2026-08-05" }),
      buildShipment({ id: "wrong-date", product: "Diesel", date_of_loading: "2026-07-01" }),
    ];
    const columnFilters: ColumnFilter[] = [
      { columnKey: "product", type: "text", value: "diesel" },
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-08-01" } },
    ];

    const result = filterEntries(shipments, { ...noFilters, columnFilters });

    expect(result).toEqual([expect.objectContaining({ id: "match" })]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/entries/filter-entries.test.ts`
Expected: FAIL — `ColumnFilter` is not exported, `EntriesFilterCriteria` still has old shape, `columnFilters` is not a recognized property.

- [ ] **Step 3: Write the implementation**

Replace the entire contents of `src/lib/entries/filter-entries.ts`:

```ts
import { bucketBillingStatus, type BillingStatus } from "@/lib/constants/status";
import { EXPORT_COLUMNS, type ColumnFilterType, type ExportColumnKey } from "@/lib/constants/export-columns";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ENTRIES_SEARCH_FIELDS: (keyof ShipmentRow)[] = [
  "company_name",
  "vehicle_no",
  "shipment_no",
  "lr_no",
  "driver_name",
  "loaded_from",
  "loaded_to",
  "product",
  "loading_party_name",
];

export const ENTRIES_STATUS_FILTER_ALL = "all" as const;

export type EntriesStatusFilterValue = typeof ENTRIES_STATUS_FILTER_ALL | BillingStatus;

export type ColumnFilterDateRangeValue = { from?: string; to?: string };

export type ColumnFilter = {
  columnKey: ExportColumnKey;
  type: ColumnFilterType;
  value: string | ColumnFilterDateRangeValue;
};

export type EntriesFilterCriteria = {
  search: string;
  columnFilters: ColumnFilter[];
};

function matchesSearch(shipment: ShipmentRow, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (normalized.length === 0) return true;

  return ENTRIES_SEARCH_FIELDS.some((field) =>
    String(shipment[field] ?? "").toLowerCase().includes(normalized),
  );
}

function resolveColumnFieldValue(shipment: ShipmentRow, columnKey: ExportColumnKey): string {
  const column = EXPORT_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column || column.field === "sr_no") return "";
  return String(shipment[column.field] ?? "");
}

function matchesTextFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const value = typeof filter.value === "string" ? filter.value : "";
  const normalized = value.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return resolveColumnFieldValue(shipment, filter.columnKey).toLowerCase().includes(normalized);
}

function matchesEnumFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const value = typeof filter.value === "string" ? filter.value : "";
  if (value === ENTRIES_STATUS_FILTER_ALL || value.length === 0) return true;
  return bucketBillingStatus(resolveColumnFieldValue(shipment, filter.columnKey)) === value;
}

function matchesDateRangeFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const range = typeof filter.value === "object" ? filter.value : {};
  const fieldValue = resolveColumnFieldValue(shipment, filter.columnKey);
  if (range.from && fieldValue < range.from) return false;
  if (range.to && fieldValue > range.to) return false;
  return true;
}

const COLUMN_FILTER_MATCHERS: Record<ColumnFilterType, (shipment: ShipmentRow, filter: ColumnFilter) => boolean> = {
  text: matchesTextFilter,
  enum: matchesEnumFilter,
  "date-range": matchesDateRangeFilter,
};

function matchesColumnFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  return COLUMN_FILTER_MATCHERS[filter.type](shipment, filter);
}

export function filterEntries(
  shipments: ShipmentRow[],
  criteria: EntriesFilterCriteria,
): ShipmentRow[] {
  return shipments.filter(
    (shipment) =>
      matchesSearch(shipment, criteria.search) &&
      criteria.columnFilters.every((filter) => matchesColumnFilter(shipment, filter)),
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/entries/filter-entries.test.ts`
Expected: PASS (all 10 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/entries/filter-entries.ts src/lib/entries/filter-entries.test.ts
git commit -m "feat: refactor filterEntries to generic per-column filters"
```

---

### Task 4: Filter/column UI copy constants

**Files:**
- Modify: `src/lib/constants/entries-filter.ts`

**Interfaces:**
- Produces: string constants consumed by Task 5 (`ColumnVisibilityPopover`) and Task 6 (`EntriesToolbar`'s generic filter control): `ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY`, `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS`, `COLUMNS_POPOVER_TRIGGER_LABEL`, `COLUMNS_POPOVER_TITLE`, `COLUMNS_POPOVER_SELECT_ALL_LABEL` (reuses `EXPORT_DIALOG_SELECT_ALL_LABEL`), `COLUMNS_POPOVER_CLEAR_ALL_LABEL` (reuses `EXPORT_DIALOG_CLEAR_ALL_LABEL`), `COLUMN_FILTER_ADD_LABEL`, `COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER`, `COLUMN_FILTER_VALUE_PLACEHOLDER`, `COLUMN_FILTER_DATE_FROM_LABEL` (reuses `EXPORT_DIALOG_DATE_FROM_LABEL`), `COLUMN_FILTER_DATE_TO_LABEL` (reuses `EXPORT_DIALOG_DATE_TO_LABEL`), `COLUMN_FILTER_REMOVE_LABEL`.

This task is pure constants, no test file needed (no logic to test — matches the existing pattern where `entries-filter.ts` itself has no dedicated test file, only consumers test their own use of it).

- [ ] **Step 1: Add the new constants**

Add to `src/lib/constants/entries-filter.ts` (append at the end, after the existing `IMPORT_DIALOG_*` constants), importing `ExportColumnKey` and the default 7-column list:

```ts
import type { ExportColumnKey } from "@/lib/constants/export-columns";

export const ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY = "entries-visible-columns";

export const DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS: ExportColumnKey[] = [
  "vehicle_no",
  "date_of_loading",
  "loaded_from",
  "loaded_to",
  "vehicle_qnt",
  "bill_amount",
  "payment_status",
  "toll_status",
];

export const COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
export const COLUMNS_POPOVER_TITLE = "Visible columns";
export const COLUMNS_POPOVER_SEARCH_PLACEHOLDER = "Filter columns...";

export const COLUMN_FILTER_ADD_LABEL = "Filter by column";
export const COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER = "Choose a column";
export const COLUMN_FILTER_VALUE_PLACEHOLDER = "Value";
export const COLUMN_FILTER_APPLY_LABEL = "Add filter";
export const COLUMN_FILTER_REMOVE_LABEL = "Remove filter";
export const COLUMN_FILTER_ENUM_ALL_LABEL = "All";
```

Note: `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS` lists 8 entries but the spec calls it "today's current 7 columns" — this is because `loaded_from`/`loaded_to` together render as one merged "Route" display in the current table (see Task 8), matching the spec's B.1 note that Route is "a merged pseudo-column option" over those two individually-selectable fields. The visible *columns rendered* stays 7 (Vehicle No, Date, Route, Qty, Bill Amount, Payment Status, Toll Status); the *keys* driving that render are 8 because Route expands to two underlying fields.

- [ ] **Step 2: Verify the file still type-checks**

Run: `npx tsc --noEmit`
Expected: PASS — no consumers reference these new constants yet, so this is purely additive.

- [ ] **Step 3: Commit**

```bash
git add src/lib/constants/entries-filter.ts
git commit -m "feat: add column visibility and generic filter UI copy constants"
```

---

### Task 5: `ColumnVisibilityPopover`

**Files:**
- Create: `src/components/entries/column-visibility-popover.tsx`
- Test: `src/components/entries/column-visibility-popover.test.tsx`

**Interfaces:**
- Consumes: `EXPORT_COLUMNS`, `ExportColumnKey` from `@/lib/constants/export-columns`; `COLUMNS_POPOVER_*` constants from Task 4; `useLocalStorageState` from Task 2; `ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY`, `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS` from Task 4; `Popover`, `PopoverTrigger`, `PopoverContent` from `@/components/ui/popover`; `Checkbox` from `@/components/ui/checkbox`; `Button` from `@/components/ui/button`; `Input` from `@/components/ui/input`.
- Produces: `ColumnVisibilityPopover({ visibleColumnKeys, onVisibleColumnKeysChange }: { visibleColumnKeys: ExportColumnKey[]; onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void })` — a controlled component. It does **not** own the `localStorage` state itself (that's owned by the caller, `EntriesPageClient`, via `useLocalStorageState`, per Task 7) — this keeps the popover reusable and keeps `dashboard-recent-entries.tsx` from needing to render it at all (spec B.3: Dashboard has no picker).

Rationale for controlled-not-owning: Task 3's spec (B.3) requires Dashboard to skip `localStorage` entirely and pin its own 7 keys. If the popover owned the hook internally, Dashboard would need to render (and hide) the popover just to avoid the hook running, which is awkward. A controlled component lets `EntriesPageClient` own the hook and pass state down, while `DashboardRecentEntries` simply never renders the popover and passes a hardcoded array directly to `EntriesTable`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/entries/column-visibility-popover.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColumnVisibilityPopover } from "./column-visibility-popover";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
import { EXPORT_COLUMN_KEYS } from "@/lib/constants/export-columns";

describe("ColumnVisibilityPopover", () => {
  it("opens to show a checkbox per export column, checked according to visibleColumnKeys", async () => {
    const user = userEvent.setup();
    render(
      <ColumnVisibilityPopover
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));

    expect(screen.getByRole("checkbox", { name: "Vehicle No" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "RTKM" })).not.toBeChecked();
  });

  it("calls onVisibleColumnKeysChange with the column added when an unchecked box is checked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("checkbox", { name: "RTKM" }));

    expect(onChange).toHaveBeenCalledWith([...DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS, "rtkm"]);
  });

  it("calls onVisibleColumnKeysChange with the column removed when a checked box is unchecked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("checkbox", { name: "Vehicle No" }));

    expect(onChange).toHaveBeenCalledWith(
      DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS.filter((key) => key !== "vehicle_no"),
    );
  });

  it("selects every column when Select All is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("button", { name: "Select All" }));

    expect(onChange).toHaveBeenCalledWith(EXPORT_COLUMN_KEYS);
  });

  it("clears all columns when Clear All is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("button", { name: "Clear All" }));

    expect(onChange).toHaveBeenCalledWith([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/column-visibility-popover.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/entries/column-visibility-popover.tsx
"use client";

import { useMemo, useState } from "react";
import { Columns3 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXPORT_COLUMNS, EXPORT_COLUMN_KEYS, type ExportColumnKey } from "@/lib/constants/export-columns";
import {
  COLUMNS_POPOVER_SEARCH_PLACEHOLDER,
  COLUMNS_POPOVER_TITLE,
  COLUMNS_POPOVER_TRIGGER_LABEL,
  EXPORT_DIALOG_CLEAR_ALL_LABEL,
  EXPORT_DIALOG_SELECT_ALL_LABEL,
} from "@/lib/constants/entries-filter";

type ColumnVisibilityPopoverProps = {
  visibleColumnKeys: ExportColumnKey[];
  onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void;
};

export function ColumnVisibilityPopover({
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: ColumnVisibilityPopoverProps) {
  const [columnSearch, setColumnSearch] = useState("");

  const visibleColumns = useMemo(() => {
    const query = columnSearch.trim().toLowerCase();
    if (!query) return EXPORT_COLUMNS;
    return EXPORT_COLUMNS.filter((column) => column.label.toLowerCase().includes(query));
  }, [columnSearch]);

  function toggleColumn(key: ExportColumnKey, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          <Columns3 className="size-3.5" />
          {COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <span className="text-[12px] font-semibold">{COLUMNS_POPOVER_TITLE}</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {visibleColumnKeys.length} of {EXPORT_COLUMNS.length}
          </span>
        </div>

        <div className="flex items-center gap-3 border-b border-border px-3 py-2">
          <Input
            value={columnSearch}
            onChange={(event) => setColumnSearch(event.target.value)}
            placeholder={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
            aria-label={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
            className="h-7 flex-1 text-xs"
          />
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              className="text-[11px] font-semibold text-primary hover:underline"
              onClick={() => onVisibleColumnKeysChange(EXPORT_COLUMN_KEYS)}
            >
              {EXPORT_DIALOG_SELECT_ALL_LABEL}
            </button>
            <button
              type="button"
              className="text-[11px] font-semibold text-primary hover:underline"
              onClick={() => onVisibleColumnKeysChange([])}
            >
              {EXPORT_DIALOG_CLEAR_ALL_LABEL}
            </button>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {visibleColumns.map((column) => (
            <label
              key={column.key}
              className="flex items-center gap-2 px-3 py-1.5 text-[12px] transition-colors hover:bg-accent"
            >
              <Checkbox
                checked={visibleColumnKeys.includes(column.key)}
                onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                aria-label={column.label}
              />
              <span className="truncate">{column.label}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/entries/column-visibility-popover.test.tsx`
Expected: PASS (all 5 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/entries/column-visibility-popover.tsx src/components/entries/column-visibility-popover.test.tsx
git commit -m "feat: add ColumnVisibilityPopover for on-screen column toggling"
```

---

### Task 6: Refactor `EntriesTable` to render from `visibleColumnKeys`

**Files:**
- Modify: `src/components/entries/entries-table.tsx`
- Test: `src/components/entries/entries-table.test.tsx`

**Interfaces:**
- Consumes: `EXPORT_COLUMNS`, `ExportColumnKey` from `@/lib/constants/export-columns`.
- Produces: `EntriesTable` now requires `visibleColumnKeys: ExportColumnKey[]` (no default — every caller, including Dashboard, must be explicit per spec B.3). `EntryRow` type widens from the current `Pick<ShipmentRow, 7 fields>` to `ShipmentRow` itself (minus the parts of `ShipmentFormInput` that aren't displayed — simplest correct option is to accept the full `ShipmentRow`, since callers already pass shipment objects that satisfy it).

The Route pseudo-column: when `visibleColumnKeys` contains **both** `"loaded_from"` and `"loaded_to"` **and they are adjacent** in the array (this is how `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS` from Task 4 is ordered), render them merged as a single "Route" header/cell exactly as today. If only one of the two is present, or they're non-adjacent, render each individually with its own `EXPORT_COLUMNS` label. This preserves the current 7-column look exactly for the default state while making both fields individually selectable per spec B.1.

- [ ] **Step 1: Write the failing tests**

Replace `src/components/entries/entries-table.test.tsx` in full:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesTable } from "./entries-table";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
import { EXPORT_COLUMN_KEYS } from "@/lib/constants/export-columns";

const shipment = {
  id: "1",
  company_name: "SDC",
  vehicle_no: "MH01AB1234",
  date_of_loading: "2026-08-10",
  shipment_no: "SHP-1",
  lr_no: "LR-1",
  driver_name: "RAM KUMAR",
  license_no: "",
  loaded_from: "IOCL Trombay",
  loaded_to: "Pune",
  product: "Diesel",
  loading_party_name: "BPCL SP2 SGC",
  vehicle_qnt: 12000,
  vehicle_qnt_unit: "KL",
  rtkm: 150,
  rate: 10,
  short_qty: 0,
  shortage_rate: 0,
  challan_status: "Pending",
  toll_status: "Payment Pending",
  toll_amount: 0,
  toll_payment_status: "Payment Pending",
  cash_toll: 0,
  cash_toll_received: 0,
  toll_short: 0,
  payment_status: "Payment Pending",
  payment_recd: 0,
  payment_details: "",
  runsheet_payment_details: "",
  entered_by: "Amit",
  license_pending: false,
  bill_amount: 1000,
  short_amount: 0,
};

describe("EntriesTable Vehicle Qty column", () => {
  it("shows the quantity together with its unit", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Vehicle Qty")).toBeInTheDocument();
    expect(screen.getByText("12000 KL")).toBeInTheDocument();
  });
});

describe("EntriesTable role gating", () => {
  it("renders Edit and Delete actions when canEdit and canDelete are both true", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("hides the Delete action when canDelete is false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("hides both Edit and Delete and disables row click when canEdit is false", async () => {
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Edit" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();

    await user.click(screen.getByText("MH01AB1234"));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

describe("EntriesTable view action", () => {
  it("renders a View action that calls onViewRow without triggering row click", async () => {
    const onViewRow = vi.fn();
    const onRowClick = vi.fn();
    const user = userEvent.setup();
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={onRowClick}
        onDelete={vi.fn()}
        onViewRow={onViewRow}
        canEdit
        canDelete
      />,
    );

    await user.click(screen.getByRole("button", { name: "View" }));

    expect(onViewRow).toHaveBeenCalledWith("1");
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("still shows View when canEdit and canDelete are both false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit={false}
        canDelete={false}
      />,
    );

    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
  });

  it("hides View when canView is explicitly false", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
        canView={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "View" })).not.toBeInTheDocument();
  });
});

describe("EntriesTable column visibility", () => {
  it("renders only the columns listed in visibleColumnKeys, merging loaded_from/loaded_to into Route", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Vehicle No.")).toBeInTheDocument();
    expect(screen.getByText("Route")).toBeInTheDocument();
    expect(screen.queryByText("Driver")).not.toBeInTheDocument();
    expect(screen.queryByText("RTKM")).not.toBeInTheDocument();
  });

  it("renders every field as its own column, including loaded_from and loaded_to separately, when visibleColumnKeys omits the merged Route pair adjacency", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={["vehicle_no", "driver_name", "rtkm", "loaded_from"]}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Driver")).toBeInTheDocument();
    expect(screen.getByText("RTKM")).toBeInTheDocument();
    expect(screen.getByText("Loaded From")).toBeInTheDocument();
    expect(screen.queryByText("Route")).not.toBeInTheDocument();
  });

  it("renders the full 31-column set without error when every column is selected", () => {
    render(
      <EntriesTable
        shipments={[shipment]}
        visibleColumnKeys={EXPORT_COLUMN_KEYS}
        onRowClick={vi.fn()}
        onDelete={vi.fn()}
        onViewRow={vi.fn()}
        canEdit
        canDelete
      />,
    );

    expect(screen.getByText("Entry By")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entries-table.test.tsx`
Expected: FAIL — `visibleColumnKeys` is required but the current component ignores it and still hardcodes 7 fixed columns (e.g. "Driver" query would fail since it's never rendered).

- [ ] **Step 3: Write the implementation**

Replace `src/components/entries/entries-table.tsx` in full:

```tsx
"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableCellMono,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_CELL_CLASSNAME, type TableRowDensity } from "@/lib/constants/table-density";
import { EXPORT_COLUMNS, type ExportColumnDefinition, type ExportColumnKey } from "@/lib/constants/export-columns";
import { cn } from "@/lib/utils";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ROUTE_SEPARATOR = " → ";
const ROUTE_PSEUDO_COLUMN_LABEL = "Route";
const ROUTE_FROM_COLUMN_KEY: ExportColumnKey = "loaded_from";
const ROUTE_TO_COLUMN_KEY: ExportColumnKey = "loaded_to";

type EntriesTableProps = {
  shipments: ShipmentRow[];
  visibleColumnKeys: ExportColumnKey[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
  onViewRow: (id: string) => void;
  rowDensity?: TableRowDensity;
  canEdit: boolean;
  canDelete: boolean;
  canView?: boolean;
};

type RenderColumn =
  | { kind: "field"; definition: ExportColumnDefinition }
  | { kind: "route" };

function buildRenderColumns(visibleColumnKeys: ExportColumnKey[]): RenderColumn[] {
  const columns: RenderColumn[] = [];

  for (let index = 0; index < visibleColumnKeys.length; index += 1) {
    const key = visibleColumnKeys[index];
    const nextKey = visibleColumnKeys[index + 1];

    if (key === ROUTE_FROM_COLUMN_KEY && nextKey === ROUTE_TO_COLUMN_KEY) {
      columns.push({ kind: "route" });
      index += 1;
      continue;
    }

    const definition = EXPORT_COLUMNS.find((column) => column.key === key);
    if (definition) columns.push({ kind: "field", definition });
  }

  return columns;
}

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

const ENUM_COLUMN_KEYS: ExportColumnKey[] = EXPORT_COLUMNS.filter((column) => column.filterType === "enum").map(
  (column) => column.key,
);

function isEnumColumn(key: ExportColumnKey): boolean {
  return ENUM_COLUMN_KEYS.includes(key);
}

function isNumericColumn(field: ExportColumnDefinition["field"]): boolean {
  return field !== "sr_no" && typeof ({} as ShipmentRow)[field as keyof ShipmentRow] !== "string";
}

function renderFieldCellContent(shipment: ShipmentRow, definition: ExportColumnDefinition, rowIndex: number) {
  if (definition.field === "sr_no") return rowIndex + 1;
  if (definition.key === "vehicle_qnt") return `${shipment.vehicle_qnt} ${shipment.vehicle_qnt_unit}`;
  if (isEnumColumn(definition.key)) return <StatusBadge status={String(shipment[definition.field])} />;
  return shipment[definition.field] as string | number;
}

export function EntriesTable({
  shipments,
  visibleColumnKeys,
  onRowClick,
  onDelete,
  onViewRow,
  rowDensity = TABLE_ROW_DENSITY.COMFORTABLE,
  canEdit,
  canDelete,
  canView = true,
}: EntriesTableProps) {
  const cellClassName = TABLE_ROW_DENSITY_CELL_CLASSNAME[rowDensity];
  const renderColumns = buildRenderColumns(visibleColumnKeys);

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {renderColumns.map((column) => {
                const key = column.kind === "route" ? "route" : column.definition.key;
                const label = column.kind === "route" ? ROUTE_PSEUDO_COLUMN_LABEL : column.definition.label;
                const alignRight =
                  column.kind === "field" && isNumericColumn(column.definition.field);

                return (
                  <TableHead
                    key={key}
                    className={cn(
                      "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                      alignRight && "text-right",
                    )}
                  >
                    {label}
                  </TableHead>
                );
              })}
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shipments.map((shipment, rowIndex) => (
              <TableRow
                key={shipment.id}
                className={cn(
                  "group border-b-border",
                  canEdit ? "cursor-pointer hover:bg-white/3" : "cursor-default",
                )}
                onClick={() => canEdit && onRowClick(shipment.id)}
              >
                {renderColumns.map((column) => {
                  if (column.kind === "route") {
                    return (
                      <TableCell key="route" className={cellClassName}>
                        {shipment.loaded_from}
                        <span className="mx-1.5 text-muted-foreground">{ROUTE_SEPARATOR.trim()}</span>
                        {shipment.loaded_to}
                      </TableCell>
                    );
                  }

                  const { definition } = column;
                  const alignRight = isNumericColumn(definition.field);
                  const content = renderFieldCellContent(shipment, definition, rowIndex);
                  const CellComponent = alignRight ? TableCellMono : TableCell;

                  return (
                    <CellComponent
                      key={definition.key}
                      className={cn(cellClassName, alignRight && "text-right")}
                    >
                      {content}
                    </CellComponent>
                  );
                })}
                <TableCell className={cn(cellClassName, "text-right")}>
                  {(canView || canEdit || canDelete) && (
                    <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {canView && (
                        <button
                          type="button"
                          aria-label="View"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onViewRow(shipment.id);
                          }}
                        >
                          <Eye className="size-3.5" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          aria-label="Edit"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onRowClick(shipment.id);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          aria-label="Delete"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(shipment.id);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between border-t border-border px-4.5 py-2.5 text-xs text-muted-foreground">
        <span>
          Showing <span className="font-mono">{shipments.length === 0 ? 0 : 1}</span>
          {"–"}
          <span className="font-mono">{shipments.length}</span> of{" "}
          <span className="font-mono">{shipments.length}</span> entries
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled
            aria-label="Previous page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"‹"}
          </button>
          <span className="px-1 font-mono text-foreground">1 / 1</span>
          <button
            type="button"
            disabled
            aria-label="Next page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"›"}
          </button>
        </div>
      </div>
    </div>
  );
}
```

Note on `isNumericColumn`: it probes an empty-object cast only to read the `typeof` of a field that's always present on real `ShipmentRow` values at runtime for every field except `sr_no` (already excluded) — this is a compile-time-only trick and never actually executes against `{}`. Replace it with an explicit allowlist instead, since probing `{}` will actually throw at runtime (`{}` has no `vehicle_qnt`, so `typeof undefined !== "string"` evaluates to `true` for every field, silently misclassifying text fields as numeric). Use this correct version instead:

```ts
const NUMERIC_COLUMN_KEYS: ExportColumnKey[] = [
  "sr_no",
  "vehicle_qnt",
  "rtkm",
  "rate",
  "bill_amount",
  "short_qty",
  "shortage_rate",
  "short_amount",
  "toll_amount",
  "cash_toll",
  "cash_toll_received",
  "toll_short",
  "payment_recd",
];

function isNumericColumn(key: ExportColumnKey): boolean {
  return NUMERIC_COLUMN_KEYS.includes(key);
}
```

Update both call sites (`alignRight` in the header map and in the body map) to call `isNumericColumn(column.definition.key)` / `isNumericColumn(definition.key)` instead of passing `.field`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entries-table.test.tsx`
Expected: PASS (all tests, including the 3 new column-visibility tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/entries/entries-table.tsx src/components/entries/entries-table.test.tsx
git commit -m "feat: make EntriesTable render columns from visibleColumnKeys"
```

---

### Task 7: Wire `ColumnVisibilityPopover` + fixed columns into `EntriesToolbar`, `EntriesPageClient`, and `DashboardRecentEntries`

**Files:**
- Modify: `src/components/entries/entries-toolbar.tsx`
- Modify: `src/components/entries/entries-toolbar.test.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`
- Modify: `src/components/dashboard/dashboard-recent-entries.tsx`

**Interfaces:**
- Consumes: `ColumnVisibilityPopover` (Task 5), `useLocalStorageState` (Task 2), `ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY`/`DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS` (Task 4), refactored `EntriesTable` (Task 6), refactored `filterEntries`/`EntriesFilterCriteria`/`ColumnFilter` (Task 3).
- Produces: `EntriesToolbar` gains `visibleColumnKeys` and `onVisibleColumnKeysChange` props, rendering `ColumnVisibilityPopover` inline. `EntriesPageClient` replaces its `paymentStatusFilter`/`tollStatusFilter` local state's role in filtering (the Select controls stay, but now translate into `ColumnFilter` entries composed with any generic filters from Task 8) and adds `visibleColumnKeys` state via `useLocalStorageState`. `DashboardRecentEntries` passes a hardcoded `visibleColumnKeys={DASHBOARD_RECENT_ENTRIES_VISIBLE_COLUMN_KEYS}` constant (the same 8-key list as `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS`, imported directly — not from `localStorage`).

This task intentionally keeps the Payment Status / Toll Status `Select` dropdowns exactly where they are (spec B.4: "no regression in the two filters users already rely on today"). Task 8 adds the *additional* generic "Filter by column" control alongside them. This task's job is only: (a) get `visibleColumnKeys` flowing end-to-end so the app compiles and the picker works, (b) translate the existing two Select values into `ColumnFilter[]` so `filterEntries` keeps working with its new signature.

- [ ] **Step 1: Write the failing test for `EntriesToolbar`'s new Columns trigger**

Add to `src/components/entries/entries-toolbar.test.tsx` (extend the existing `renderToolbar` helper's default props and add a new `describe` block):

```tsx
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
```

Update the `renderToolbar` helper's default `props` object to include:

```tsx
    visibleColumnKeys: DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
    onVisibleColumnKeysChange: vi.fn(),
```

Add a new test block:

```tsx
describe("EntriesToolbar column visibility", () => {
  it("renders a Columns trigger that opens the column visibility popover", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "Columns" }));

    expect(screen.getByText("Visible columns")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: FAIL — no "Columns" button exists yet in `EntriesToolbar`.

- [ ] **Step 3: Update `EntriesToolbar`**

In `src/components/entries/entries-toolbar.tsx`, add the import and props, and render the popover. Add to the imports:

```tsx
import { ColumnVisibilityPopover } from "./column-visibility-popover";
import type { ExportColumnKey } from "@/lib/constants/export-columns";
```

Add to `EntriesToolbarProps`:

```tsx
  visibleColumnKeys: ExportColumnKey[];
  onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void;
```

Add to the destructured props in the function signature:

```tsx
  visibleColumnKeys,
  onVisibleColumnKeysChange,
```

Add the popover to the JSX, right after the row-density `role="group"` block and before the closing `</div>` of the flex row:

```tsx
        <ColumnVisibilityPopover
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={onVisibleColumnKeysChange}
        />
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: PASS.

- [ ] **Step 5: Wire into `EntriesPageClient`**

In `src/app/(shell)/entries/entries-page-client.tsx`:

Add imports:

```tsx
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import {
  ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY,
  DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
} from "@/lib/constants/entries-filter";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
```

Replace the `ExportColumnKey` type-only import line (already present) — keep it, it's still used for `exportColumns`.

Add new state, right after the existing `rowDensity` state declaration:

```tsx
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<ExportColumnKey[]>(
    ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY,
    DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
  );
```

Replace the `filteredShipments` `useMemo` — it currently passes the old `EntriesFilterCriteria` shape. Build the `columnFilters` array from the two status selects:

```tsx
  const statusColumnFilters = useMemo((): ColumnFilter[] => {
    const filters: ColumnFilter[] = [];
    if (paymentStatusFilter !== ENTRIES_STATUS_FILTER_ALL) {
      filters.push({ columnKey: "payment_status", type: "enum", value: paymentStatusFilter });
    }
    if (tollStatusFilter !== ENTRIES_STATUS_FILTER_ALL) {
      filters.push({ columnKey: "toll_status", type: "enum", value: tollStatusFilter });
    }
    return filters;
  }, [paymentStatusFilter, tollStatusFilter]);

  const filteredShipments = useMemo(
    () =>
      filterEntries(initialShipments, {
        search,
        columnFilters: statusColumnFilters,
      }),
    [initialShipments, search, statusColumnFilters],
  );
```

Remove the now-unused `dateFrom`/`dateTo`/`vehicleNo` properties that were previously passed into `filterEntries` from `exportFilters` — those belonged to the Export dialog's separate date/vehicle filter bar (`ExportRowFilters`, untouched), not the on-screen `filterEntries` call; confirm by checking that `exportFilters` is still used only by `ExportColumnsDialog` and the `printRows`/`isExportFilterActive` computations below, which remain unchanged.

Pass the new props to `EntriesToolbar` and `EntriesTable`:

```tsx
          <EntriesToolbar
            search={search}
            onSearchChange={setSearch}
            paymentStatus={paymentStatusFilter}
            onPaymentStatusChange={setPaymentStatusFilter}
            tollStatus={tollStatusFilter}
            onTollStatusChange={setTollStatusFilter}
            rowDensity={rowDensity}
            onRowDensityChange={setRowDensity}
            isExportFilterActive={isExportFilterActive}
            onClearExportFilter={clearExportFilter}
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={setVisibleColumnKeys}
          />

          <EntriesTable
            shipments={filteredShipments}
            visibleColumnKeys={visibleColumnKeys}
            onRowClick={openEditEntry}
            onDelete={setPendingDeleteId}
            onViewRow={openViewEntry}
            rowDensity={rowDensity}
            canEdit={canEditEntries}
            canDelete={canDeleteEntries}
          />
```

- [ ] **Step 6: Wire fixed columns into `DashboardRecentEntries`**

In `src/components/dashboard/dashboard-recent-entries.tsx`, add the import:

```tsx
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
```

Pass the prop to `EntriesTable`:

```tsx
      <EntriesTable
        shipments={shipments}
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onRowClick={openEditEntry}
        onDelete={() => {}}
        onViewRow={() => {}}
        canView={false}
        canEdit={canEditEntries}
        canDelete={DASHBOARD_RECENT_ENTRIES_CAN_DELETE}
      />
```

Reusing the shared `DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS` constant (rather than a Dashboard-local copy) satisfies both DRY and spec B.3's "the same current 7-column default" — Dashboard just never reads or writes `localStorage`, so it can never drift from this pinned value even if the user customizes their Entries page columns.

- [ ] **Step 7: Type-check and run the full test suite**

Run: `npx tsc --noEmit`
Expected: PASS — no leftover references to the old `EntriesFilterCriteria` shape.

Run: `npx vitest run`
Expected: PASS — all suites, including `entries-page-client.test.tsx` if it asserts on `filterEntries` call shape (check its content; if it references old criteria fields, update it to the new `columnFilters` shape following the same pattern as Task 3's test rewrite).

- [ ] **Step 8: Commit**

```bash
git add src/components/entries/entries-toolbar.tsx src/components/entries/entries-toolbar.test.tsx src/app/\(shell\)/entries/entries-page-client.tsx src/components/dashboard/dashboard-recent-entries.tsx
git commit -m "feat: wire column visibility picker into Entries page, pin Dashboard columns"
```

---

### Task 8: Generic "Filter by column" control with removable chips

**Files:**
- Modify: `src/lib/constants/entries-filter.ts`
- Modify: `src/components/entries/entries-toolbar.tsx`
- Modify: `src/components/entries/entries-toolbar.test.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`

**Interfaces:**
- Consumes: `ColumnFilter`, `EntriesFilterCriteria` (Task 3); `EXPORT_COLUMNS`, `ExportColumnKey`, `ColumnFilterType` (Task 1); `BILLING_STATUS`, `BILLING_STATUS_LABEL` (existing, `@/lib/constants/status`); `Select`, `Badge`, `Input` (existing UI primitives).
- Produces: `EntriesToolbar` gains `columnFilters: ColumnFilter[]` and `onColumnFiltersChange: (filters: ColumnFilter[]) => void` props. Internally renders: a column-key `Select` (excluding `sr_no`, `payment_status`, and `toll_status` — those two remain reachable only via the existing dedicated Selects to avoid a confusing duplicate control, per spec B.4's "pre-wired shortcuts" framing) + a type-appropriate value input (`Input` for text, `Select` of `BILLING_STATUS` values for enum, two date `Input`s for date-range) + an "Add filter" button; below that, removable `Badge` chips, one per active entry in `columnFilters`, each with an `X` button that removes that entry.

`EntriesPageClient` combines `statusColumnFilters` (Task 7, from the two dedicated Selects) with the new generic `columnFilters` state via array concatenation before calling `filterEntries` — both mechanisms produce the same `ColumnFilter` shape, so composing them is just `[...statusColumnFilters, ...genericColumnFilters]`.

- [ ] **Step 1: Add filter-control constants**

Add to `src/lib/constants/entries-filter.ts`, after the constants added in Task 4:

```ts
export const COLUMN_FILTER_EXCLUDED_KEYS: ExportColumnKey[] = ["sr_no", "payment_status", "toll_status"];
```

- [ ] **Step 2: Write the failing test**

Add to `src/components/entries/entries-toolbar.test.tsx`. Update the `renderToolbar` helper's default props to also include:

```tsx
    columnFilters: [] as ColumnFilter[],
    onColumnFiltersChange: vi.fn(),
```

Add the import:

```tsx
import type { ColumnFilter } from "@/lib/entries/filter-entries";
```

Add a new test block:

```tsx
describe("EntriesToolbar generic column filter", () => {
  it("renders a column picker and, once a text column is chosen, a value input", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "Filter by column" }));
    await user.click(screen.getByRole("combobox", { name: "Choose a column" }));
    await user.click(screen.getByRole("option", { name: "Driver" }));

    expect(screen.getByPlaceholderText("Value")).toBeInTheDocument();
  });

  it("calls onColumnFiltersChange with a new text ColumnFilter when Add filter is clicked", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.click(screen.getByRole("button", { name: "Filter by column" }));
    await user.click(screen.getByRole("combobox", { name: "Choose a column" }));
    await user.click(screen.getByRole("option", { name: "Driver" }));
    await user.type(screen.getByPlaceholderText("Value"), "Ram");
    await user.click(screen.getByRole("button", { name: "Add filter" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "driver_name", type: "text", value: "Ram" },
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
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: FAIL — no "Filter by column" control exists yet.

- [ ] **Step 4: Implement the generic filter control in `EntriesToolbar`**

Add imports to `src/components/entries/entries-toolbar.tsx`:

```tsx
import { useState } from "react";
import { BILLING_STATUS, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
import {
  COLUMN_FILTER_ADD_LABEL,
  COLUMN_FILTER_APPLY_LABEL,
  COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER,
  COLUMN_FILTER_ENUM_ALL_LABEL,
  COLUMN_FILTER_EXCLUDED_KEYS,
  COLUMN_FILTER_REMOVE_LABEL,
  COLUMN_FILTER_VALUE_PLACEHOLDER,
  EXPORT_DIALOG_DATE_FROM_LABEL,
  EXPORT_DIALOG_DATE_TO_LABEL,
} from "@/lib/constants/entries-filter";
```

Add to `EntriesToolbarProps`:

```tsx
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
```

Add to the destructured props:

```tsx
  columnFilters,
  onColumnFiltersChange,
```

Add a module-level constant listing the selectable columns (filtered once, not recomputed per render — module scope, outside the component):

```tsx
const COLUMN_FILTER_SELECTABLE_COLUMNS = EXPORT_COLUMNS.filter(
  (column) => !COLUMN_FILTER_EXCLUDED_KEYS.includes(column.key),
);

const COLUMN_FILTER_ENUM_STATUS_OPTIONS = [
  { value: BILLING_STATUS.PAID, label: BILLING_STATUS_LABEL[BILLING_STATUS.PAID] },
  { value: BILLING_STATUS.PARTIAL, label: BILLING_STATUS_LABEL[BILLING_STATUS.PARTIAL] },
  { value: BILLING_STATUS.PENDING, label: BILLING_STATUS_LABEL[BILLING_STATUS.PENDING] },
];

function describeColumnFilter(filter: ColumnFilter): string {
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
    const enumLabel = COLUMN_FILTER_ENUM_STATUS_OPTIONS.find((option) => option.value === filter.value)?.label;
    return `${label}: ${enumLabel ?? filter.value}`;
  }

  return `${label}: ${filter.value}`;
}
```

Inside the `EntriesToolbar` function body, add local state for the draft filter being built and a handler to commit it:

```tsx
  const [draftColumnKey, setDraftColumnKey] = useState<ExportColumnKey | "">("");
  const [draftTextValue, setDraftTextValue] = useState("");
  const [draftEnumValue, setDraftEnumValue] = useState<string>(BILLING_STATUS.PAID);
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const draftColumn = COLUMN_FILTER_SELECTABLE_COLUMNS.find((column) => column.key === draftColumnKey);

  function resetDraft() {
    setDraftColumnKey("");
    setDraftTextValue("");
    setDraftEnumValue(BILLING_STATUS.PAID);
    setDraftDateFrom("");
    setDraftDateTo("");
  }

  function addDraftFilter() {
    if (!draftColumn) return;

    if (draftColumn.filterType === "text") {
      if (draftTextValue.trim().length === 0) return;
      onColumnFiltersChange([...columnFilters, { columnKey: draftColumn.key, type: "text", value: draftTextValue }]);
    } else if (draftColumn.filterType === "enum") {
      onColumnFiltersChange([...columnFilters, { columnKey: draftColumn.key, type: "enum", value: draftEnumValue }]);
    } else {
      if (!draftDateFrom && !draftDateTo) return;
      onColumnFiltersChange([
        ...columnFilters,
        { columnKey: draftColumn.key, type: "date-range", value: { from: draftDateFrom || undefined, to: draftDateTo || undefined } },
      ]);
    }

    resetDraft();
  }

  function removeColumnFilter(index: number) {
    onColumnFiltersChange(columnFilters.filter((_, existingIndex) => existingIndex !== index));
  }
```

Add the control's JSX inside `PanelSectionCard`, as a second row below the existing `<div className="flex flex-wrap items-end gap-3.5 p-4">...</div>` block (sibling, not nested):

```tsx
      <div className="flex flex-wrap items-end gap-3 border-t border-border p-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-column-filter-select">{COLUMN_FILTER_ADD_LABEL}</Label>
          <Select value={draftColumnKey} onValueChange={(value) => setDraftColumnKey(value as ExportColumnKey)}>
            <SelectTrigger id="entries-column-filter-select" aria-label={COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER} className="min-w-44">
              <SelectValue placeholder={COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER} />
            </SelectTrigger>
            <SelectContent>
              {COLUMN_FILTER_SELECTABLE_COLUMNS.map((column) => (
                <SelectItem key={column.key} value={column.key}>
                  {column.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {draftColumn?.filterType === "text" && (
          <Input
            value={draftTextValue}
            onChange={(event) => setDraftTextValue(event.target.value)}
            placeholder={COLUMN_FILTER_VALUE_PLACEHOLDER}
            aria-label={COLUMN_FILTER_VALUE_PLACEHOLDER}
            className="max-w-48"
          />
        )}

        {draftColumn?.filterType === "enum" && (
          <Select value={draftEnumValue} onValueChange={setDraftEnumValue}>
            <SelectTrigger aria-label={COLUMN_FILTER_VALUE_PLACEHOLDER} className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COLUMN_FILTER_ENUM_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {draftColumn?.filterType === "date-range" && (
          <div className="flex gap-2">
            <Input
              type="date"
              value={draftDateFrom}
              onChange={(event) => setDraftDateFrom(event.target.value)}
              aria-label={EXPORT_DIALOG_DATE_FROM_LABEL}
            />
            <Input
              type="date"
              value={draftDateTo}
              onChange={(event) => setDraftDateTo(event.target.value)}
              aria-label={EXPORT_DIALOG_DATE_TO_LABEL}
            />
          </div>
        )}

        {draftColumn && (
          <Button type="button" variant="outline" onClick={addDraftFilter}>
            {COLUMN_FILTER_APPLY_LABEL}
          </Button>
        )}

        {columnFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {columnFilters.map((filter, index) => (
              <Badge key={`${filter.columnKey}-${index}`} variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
                {describeColumnFilter(filter)}
                <button
                  type="button"
                  aria-label={COLUMN_FILTER_REMOVE_LABEL}
                  onClick={() => removeColumnFilter(index)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
```

`Button` is already imported in this file (used by other Entries components? check — actually `entries-toolbar.tsx` currently has no `Button` import). Add it:

```tsx
import { Button } from "@/components/ui/button";
```

`X` is already imported at the top of the file (used by the export-filter badge). No new import needed for it.

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/entries/entries-toolbar.test.tsx`
Expected: PASS.

- [ ] **Step 6: Wire `columnFilters` state into `EntriesPageClient`**

In `src/app/(shell)/entries/entries-page-client.tsx`, add state:

```tsx
  const [genericColumnFilters, setGenericColumnFilters] = useState<ColumnFilter[]>([]);
```

Update the `filteredShipments` `useMemo` from Task 7 to compose both filter sources:

```tsx
  const filteredShipments = useMemo(
    () =>
      filterEntries(initialShipments, {
        search,
        columnFilters: [...statusColumnFilters, ...genericColumnFilters],
      }),
    [initialShipments, search, statusColumnFilters, genericColumnFilters],
  );
```

Pass the new props to `EntriesToolbar`:

```tsx
            columnFilters={genericColumnFilters}
            onColumnFiltersChange={setGenericColumnFilters}
```

(add these two lines inside the existing `<EntriesToolbar ... />` JSX block from Task 7, alongside `visibleColumnKeys`/`onVisibleColumnKeysChange`).

- [ ] **Step 7: Run the full test suite and type-check**

Run: `npx tsc --noEmit`
Expected: PASS.

Run: `npx vitest run`
Expected: PASS — every suite green.

- [ ] **Step 8: Commit**

```bash
git add src/lib/constants/entries-filter.ts src/components/entries/entries-toolbar.tsx src/components/entries/entries-toolbar.test.tsx src/app/\(shell\)/entries/entries-page-client.tsx
git commit -m "feat: add generic per-column filter control with removable chips"
```

---

### Task 9: Manual in-browser verification

**Files:** none (manual QA pass, no code changes expected unless a bug surfaces).

- [ ] **Step 1: Start the dev server**

Run: `npm run dev`

- [ ] **Step 2: Verify Entries page column picker**

Navigate to `/entries`. Confirm:
- Table shows the same 7 visual columns as before this change (Vehicle No., Date of Loading, Route, Vehicle Qty, Bill Amount, Payment Status, Toll Status) plus Actions.
- Click "Columns" — a popover opens with a checkbox per field, search box, Select All / Clear All.
- Check a few additional fields (e.g. Driver, RTKM) — table gains those columns immediately, horizontally scrollable if wide.
- Reload the page — the customized column set persists (localStorage).
- Click "Clear All" then close the popover — table shows only the Actions column; re-open and click "Select All" to restore all 31.

- [ ] **Step 3: Verify Dashboard is unaffected**

Navigate to the Dashboard page (with recent entries). Confirm it still shows exactly the original 7 columns, with no "Columns" button, regardless of what was customized on the Entries page in Step 2.

- [ ] **Step 4: Verify generic filtering**

On `/entries`, confirm:
- Payment Status and Toll Status dropdowns still filter exactly as before.
- "Filter by column" — pick a text column (e.g. Driver), type a value, click "Add filter" — a chip appears and the table filters to matching rows.
- Pick a date column (Date of Loading) — From/To date inputs appear; set a range, add — chip appears, table filters accordingly.
- Remove a chip — filter clears, table updates.
- Combine a column filter with the Search box and the Payment Status dropdown — all apply together (AND semantics).

- [ ] **Step 5: Fix any issues found, otherwise proceed**

If any manual check fails, fix the underlying code (not the test), re-run `npx vitest run`, and re-verify manually before moving on. No commit needed for this task unless a fix was required — if a fix was made, commit it separately with a message describing the bug fixed.

---

## Self-Review Notes

- **Spec coverage:** B.1 (column-config-driven table, Route pseudo-column) → Task 6. B.2 (picker, localStorage persistence, default-7 behavior) → Tasks 2, 4, 5, 7. B.3 (Dashboard stays pinned) → Task 7 Step 6. B.4 (generic `ColumnFilter`/`filterEntries`, per-column `filterType`, UI control with chips, existing Selects preserved) → Tasks 1, 3, 8. B.5 (unit tests for `filterEntries`, component tests for `EntriesTable` and the confirm-delete dialog) → Tasks 3, 6; `ConfirmDeleteDialog` tests already exist from Part A and are unaffected by this plan. Manual verification → Task 9.
- **Placeholder scan:** no "TBD"/"add appropriate handling" left; every step has literal code.
- **Type consistency:** `ColumnFilter`, `EntriesFilterCriteria`, `ExportColumnKey`, `ColumnFilterType` are defined once (Tasks 1 and 3) and imported identically by every later task; `visibleColumnKeys`/`onVisibleColumnKeysChange` naming is consistent across `ColumnVisibilityPopover`, `EntriesToolbar`, `EntriesTable`, `EntriesPageClient`, and `DashboardRecentEntries`.
- **"Clear All" label collision:** `ColumnVisibilityPopover` (Task 5) and `ExportColumnsDialog` (pre-existing) each render their own "Select All"/"Clear All" buttons. They are never open at the same time in normal use (one is a `Popover`, the other a `Dialog`, and existing tests only interact with one at a time), so `getByRole("button", { name: "Clear All" })` stays unambiguous in every test in this plan and in the pre-existing `entries-page-client.test.tsx` "only prints the columns selected" test. If a future task ever needs both open simultaneously, scope queries with `within()`.
