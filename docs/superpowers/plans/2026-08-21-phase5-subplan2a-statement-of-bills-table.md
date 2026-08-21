# Phase 5 Sub-plan 2A: Statement of Bills — Types, Table, Filters, Column Picker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Statement of Bills sub-tab's `"Coming in Phase 5."` stub with a real, read-and-filter view over the live `statement_of_bills` table: the full 25-column table (spec §11.2), a separate column-visibility picker (spec §4.B — distinct from Daily Loading's export picker), and filters (search, date-range on Loading Date falling back to Bill Date, Tanker No., Payment Status). No write path yet (no Add Row, no Update Payment, no delete, no export/print) — that's sub-plan 2B.

**Architecture:** Mirrors the Daily Loading (`entries`) sub-tab's established file-per-concern pattern exactly: a domain type colocated with its first server-side consumer (a new read query module, since there's no `save-statement-of-bill.ts` yet in this sub-plan), a column-definition array (`STATEMENT_OF_BILLS_COLUMNS`) parallel to `export-columns.ts`, a filter module parallel to `filter-entries.ts`, and presentational components under a new `src/components/statement-of-bills/` directory parallel to `src/components/entries/`. The `statement_of_bills` table and RLS already exist live (Phase 5 sub-plan 1) — this sub-plan only reads from it. `bucketBillingStatus` (already fixed to check "partial" before "paid") is reused as-is for `payment_status`; no new status logic. Since SoB dates are now native Postgres `date` columns (fixed at the schema layer in sub-plan 1), this sub-plan introduces the codebase's first real display-date formatter (`formatDisplayDate`) so storage stays ISO and formatting happens only at render — no other module in this codebase currently does this, so this is new, not a refactor.

**Tech Stack:** Next.js App Router (server component + `"use client"` split, matching `entries/page.tsx` / `entries-page-client.tsx`), Supabase server client (`createSupabaseServerClient`), shadcn/ui table/badge/popover primitives already in use for Daily Loading, `date-fns` (already a dependency, used by the Documents tab for calendar-correct date math) for date formatting.

## Global Constraints

- No magic strings/numbers — every literal that carries meaning (table name, column keys, storage keys, labels) lives in a named constant, matching every existing module in this codebase (per CLAUDE.md).
- Reuse `bucketBillingStatus`/`BILLING_STATUS_BADGE_VARIANT`/`BILLING_STATUS_LABEL` from `src/lib/constants/status.ts` as-is for `payment_status` — do not duplicate or reimplement status-tone logic (per CLAUDE.md DRY).
- The 25-column order for `STATEMENT_OF_BILLS_COLUMNS` must exactly match spec §11.2: PMT Status · Bill No · Bill Date · Loading Date · LR No / Runsheet No · Tanker No · From · To · Product · Party's Name · Loaded Qty · Unloaded Qty · Shortage Qty · Rate Rs · Bill Value · Detention Charges · Advance · Advance Details · TDS Amt · Shortage Amt · Commission Amt · Amount Diff · Amt Received · Payment Status · Payment Details.
- This column picker is a **separate, second implementation** from `ColumnVisibilityPopover`/`ExportColumnsDialog` (Daily Loading's) per spec §4.B — do not attempt to generalize the two into one shared component in this sub-plan; follow the codebase's established per-domain-parallel-implementation convention (confirmed in prior sub-plan research: Documents never reused Entries' export code either).
- Every money column (`loaded_qty`, `unloaded_qty`, `shortage_qty`, `rate_rs`, `bill_value`, `detention_charges`, `advance`, `tds_amt`, `shortage_amt`, `commission_amt`, `amount_diff`, `amt_received`) renders via `formatCurrency` from `src/lib/format-currency.ts` where it represents a rupee amount — `loaded_qty`/`unloaded_qty`/`shortage_qty` are quantities, not currency, and render as plain right-aligned numbers instead (matching how `vehicle_qnt`/`short_qty` render in `EntriesTable`, not `formatCurrency`).
- Date columns (`bill_date`, `loading_date`) are native Postgres `date` (ISO `YYYY-MM-DD` from Supabase) — format to `DD.MM.YYYY` only at render time via the new `formatDisplayDate` helper, never reformat/rewrite storage.
- Soft-delete filter: every read of `statement_of_bills` excludes rows where `deleted_at is not null`, matching every existing table's read pattern in this codebase.
- Role gating for this sub-plan's UI surface is view-only for now (no create/edit/delete actions exist yet), so no role checks are needed in this sub-plan beyond what already gates entry to `(shell)` routes.
- Every new module gets a colocated test in the same change, per CLAUDE.md Testing.

---

### Task 1: `StatementOfBillRow` type + read query

**Files:**
- Create: `src/lib/supabase/queries/statement-of-bills.ts`
- Test: `src/lib/supabase/queries/statement-of-bills.test.ts`

**Interfaces:**
- Consumes: `createSupabaseServerClient()` from `src/lib/supabase/server.ts` (existing).
- Produces: `type StatementOfBillRow` (25 fields + `id`, matching the DB schema's snake_case columns exactly, minus `deleted_at`/`created_at`/`updated_at`/`linked_bill_id`/`linked_bill_type` which are internal and not rendered in this sub-plan but still selected so later sub-plans don't need a second query change); `STATEMENT_OF_BILLS_TABLE` constant; `getActiveStatementOfBillRows(): Promise<StatementOfBillRow[]>`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/supabase/queries/statement-of-bills.test.ts
import { describe, expect, it, vi } from "vitest";
import { getActiveStatementOfBillRows, STATEMENT_OF_BILLS_TABLE } from "./statement-of-bills";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveStatementOfBillRows", () => {
  it("queries the statement_of_bills table excluding soft-deleted rows, newest bill date first", async () => {
    mockOrder.mockResolvedValueOnce({ data: [{ id: "row-1" }], error: null });

    const result = await getActiveStatementOfBillRows();

    expect(mockFrom).toHaveBeenCalledWith(STATEMENT_OF_BILLS_TABLE);
    expect(mockSelect).toHaveBeenCalledWith("*");
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("bill_date", { ascending: false });
    expect(result).toEqual([{ id: "row-1" }]);
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValueOnce({ data: null, error: { message: "boom" } });

    const result = await getActiveStatementOfBillRows();

    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/supabase/queries/statement-of-bills.test.ts`
Expected: FAIL with "Cannot find module './statement-of-bills'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/supabase/queries/statement-of-bills.ts
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const STATEMENT_OF_BILLS_TABLE = "statement_of_bills";

export type StatementOfBillRow = {
  id: string;
  pmt_status: string | null;
  bill_no: string | null;
  bill_date: string | null;
  loading_date: string | null;
  lr_runsheet_no: string | null;
  tanker_no: string | null;
  from_location: string | null;
  to_location: string | null;
  product: string | null;
  party_name: string | null;
  loaded_qty: number | null;
  unloaded_qty: number | null;
  shortage_qty: number | null;
  rate_rs: number | null;
  bill_value: number | null;
  detention_charges: number | null;
  advance: number | null;
  advance_details: string | null;
  tds_amt: number | null;
  shortage_amt: number | null;
  commission_amt: number | null;
  amount_diff: number | null;
  amt_received: number | null;
  payment_status: string | null;
  payment_details: string | null;
  linked_bill_id: string | null;
  linked_bill_type: "runsheet" | "toll" | null;
};

export async function getActiveStatementOfBillRows(): Promise<StatementOfBillRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("bill_date", { ascending: false });

  if (error) return [];

  return data as StatementOfBillRow[];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/supabase/queries/statement-of-bills.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/queries/statement-of-bills.ts src/lib/supabase/queries/statement-of-bills.test.ts
git commit -m "feat: add Statement of Bills read query and row type"
```

---

### Task 2: Column definitions (`STATEMENT_OF_BILLS_COLUMNS`)

**Files:**
- Create: `src/lib/constants/statement-of-bills-columns.ts`
- Test: `src/lib/constants/statement-of-bills-columns.test.ts`

**Interfaces:**
- Consumes: `StatementOfBillRow` from Task 1.
- Produces: `type StatementOfBillColumnKey` (25-value union), `type StatementOfBillColumnDefinition = { key; label; field; filterType; kind }`, `STATEMENT_OF_BILLS_COLUMNS: StatementOfBillColumnDefinition[]`, `STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[]`, `DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[]`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/constants/statement-of-bills-columns.test.ts
import { describe, expect, it } from "vitest";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  STATEMENT_OF_BILLS_COLUMN_KEYS,
  DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS,
} from "./statement-of-bills-columns";

describe("STATEMENT_OF_BILLS_COLUMNS", () => {
  it("has exactly 25 columns in spec §11.2 order", () => {
    expect(STATEMENT_OF_BILLS_COLUMNS.map((c) => c.label)).toEqual([
      "PMT Status", "Bill No", "Bill Date", "Loading Date", "LR No / Runsheet No",
      "Tanker No", "From", "To", "Product", "Party's Name", "Loaded Qty",
      "Unloaded Qty", "Shortage Qty", "Rate Rs", "Bill Value", "Detention Charges",
      "Advance", "Advance Details", "TDS Amt", "Shortage Amt", "Commission Amt",
      "Amount Diff", "Amt Received", "Payment Status", "Payment Details",
    ]);
  });

  it("has a unique key per column matching STATEMENT_OF_BILLS_COLUMN_KEYS", () => {
    expect(STATEMENT_OF_BILLS_COLUMN_KEYS).toHaveLength(25);
    expect(new Set(STATEMENT_OF_BILLS_COLUMN_KEYS).size).toBe(25);
  });

  it("marks bill_date and loading_date columns as date kind", () => {
    const billDate = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "bill_date");
    const loadingDate = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "loading_date");
    expect(billDate?.kind).toBe("date");
    expect(loadingDate?.kind).toBe("date");
  });

  it("marks money columns as money kind and quantity columns as number kind", () => {
    const billValue = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "bill_value");
    const loadedQty = STATEMENT_OF_BILLS_COLUMNS.find((c) => c.key === "loaded_qty");
    expect(billValue?.kind).toBe("money");
    expect(loadedQty?.kind).toBe("number");
  });

  it("defaults visible columns to a non-empty subset of all column keys", () => {
    expect(DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS.length).toBeGreaterThan(0);
    for (const key of DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS) {
      expect(STATEMENT_OF_BILLS_COLUMN_KEYS).toContain(key);
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/constants/statement-of-bills-columns.test.ts`
Expected: FAIL with "Cannot find module './statement-of-bills-columns'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/constants/statement-of-bills-columns.ts
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export type StatementOfBillColumnKey =
  | "pmt_status"
  | "bill_no"
  | "bill_date"
  | "loading_date"
  | "lr_runsheet_no"
  | "tanker_no"
  | "from_location"
  | "to_location"
  | "product"
  | "party_name"
  | "loaded_qty"
  | "unloaded_qty"
  | "shortage_qty"
  | "rate_rs"
  | "bill_value"
  | "detention_charges"
  | "advance"
  | "advance_details"
  | "tds_amt"
  | "shortage_amt"
  | "commission_amt"
  | "amount_diff"
  | "amt_received"
  | "payment_status"
  | "payment_details";

export type StatementOfBillColumnFilterType = "text" | "enum" | "date-range";
export type StatementOfBillColumnKind = "text" | "number" | "money" | "date" | "enum";

export type StatementOfBillColumnDefinition = {
  key: StatementOfBillColumnKey;
  label: string;
  field: keyof StatementOfBillRow;
  filterType: StatementOfBillColumnFilterType;
  kind: StatementOfBillColumnKind;
};

export const STATEMENT_OF_BILLS_COLUMNS: StatementOfBillColumnDefinition[] = [
  { key: "pmt_status", label: "PMT Status", field: "pmt_status", filterType: "text", kind: "text" },
  { key: "bill_no", label: "Bill No", field: "bill_no", filterType: "text", kind: "text" },
  { key: "bill_date", label: "Bill Date", field: "bill_date", filterType: "date-range", kind: "date" },
  { key: "loading_date", label: "Loading Date", field: "loading_date", filterType: "date-range", kind: "date" },
  { key: "lr_runsheet_no", label: "LR No / Runsheet No", field: "lr_runsheet_no", filterType: "text", kind: "text" },
  { key: "tanker_no", label: "Tanker No", field: "tanker_no", filterType: "text", kind: "text" },
  { key: "from_location", label: "From", field: "from_location", filterType: "text", kind: "text" },
  { key: "to_location", label: "To", field: "to_location", filterType: "text", kind: "text" },
  { key: "product", label: "Product", field: "product", filterType: "text", kind: "text" },
  { key: "party_name", label: "Party's Name", field: "party_name", filterType: "text", kind: "text" },
  { key: "loaded_qty", label: "Loaded Qty", field: "loaded_qty", filterType: "text", kind: "number" },
  { key: "unloaded_qty", label: "Unloaded Qty", field: "unloaded_qty", filterType: "text", kind: "number" },
  { key: "shortage_qty", label: "Shortage Qty", field: "shortage_qty", filterType: "text", kind: "number" },
  { key: "rate_rs", label: "Rate Rs", field: "rate_rs", filterType: "text", kind: "money" },
  { key: "bill_value", label: "Bill Value", field: "bill_value", filterType: "text", kind: "money" },
  { key: "detention_charges", label: "Detention Charges", field: "detention_charges", filterType: "text", kind: "money" },
  { key: "advance", label: "Advance", field: "advance", filterType: "text", kind: "money" },
  { key: "advance_details", label: "Advance Details", field: "advance_details", filterType: "text", kind: "text" },
  { key: "tds_amt", label: "TDS Amt", field: "tds_amt", filterType: "text", kind: "money" },
  { key: "shortage_amt", label: "Shortage Amt", field: "shortage_amt", filterType: "text", kind: "money" },
  { key: "commission_amt", label: "Commission Amt", field: "commission_amt", filterType: "text", kind: "money" },
  { key: "amount_diff", label: "Amount Diff", field: "amount_diff", filterType: "text", kind: "money" },
  { key: "amt_received", label: "Amt Received", field: "amt_received", filterType: "text", kind: "money" },
  { key: "payment_status", label: "Payment Status", field: "payment_status", filterType: "enum", kind: "enum" },
  { key: "payment_details", label: "Payment Details", field: "payment_details", filterType: "text", kind: "text" },
];

export const STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[] =
  STATEMENT_OF_BILLS_COLUMNS.map((c) => c.key);

export const DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[] = [
  "bill_no",
  "bill_date",
  "tanker_no",
  "from_location",
  "to_location",
  "party_name",
  "bill_value",
  "amt_received",
  "payment_status",
];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/constants/statement-of-bills-columns.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/constants/statement-of-bills-columns.ts src/lib/constants/statement-of-bills-columns.test.ts
git commit -m "feat: add Statement of Bills column definitions"
```

---

### Task 3: `formatDisplayDate` helper

**Files:**
- Create: `src/lib/format-date.ts`
- Test: `src/lib/format-date.test.ts`

**Interfaces:**
- Consumes: `date-fns` `parseISO`/`isValid`/`format` (existing dependency, already used by `src/lib/documents/`).
- Produces: `formatDisplayDate(isoDate: string | null): string`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/format-date.test.ts
import { describe, expect, it } from "vitest";
import { formatDisplayDate } from "./format-date";

describe("formatDisplayDate", () => {
  it("formats an ISO date as DD.MM.YYYY", () => {
    expect(formatDisplayDate("2026-03-05")).toBe("05.03.2026");
  });

  it("returns an empty string for null", () => {
    expect(formatDisplayDate(null)).toBe("");
  });

  it("returns an empty string for an unparseable value", () => {
    expect(formatDisplayDate("not-a-date")).toBe("");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/format-date.test.ts`
Expected: FAIL with "Cannot find module './format-date'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/format-date.ts
import { format, isValid, parseISO } from "date-fns";

const DISPLAY_DATE_FORMAT = "dd.MM.yyyy";

export function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return "";
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return "";
  return format(parsed, DISPLAY_DATE_FORMAT);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/format-date.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/format-date.ts src/lib/format-date.test.ts
git commit -m "feat: add display-date formatter for canonical date columns"
```

---

### Task 4: Filter logic (`filterStatementOfBills`)

**Files:**
- Create: `src/lib/statement-of-bills/filter-statement-of-bills.ts`
- Test: `src/lib/statement-of-bills/filter-statement-of-bills.test.ts`

**Interfaces:**
- Consumes: `StatementOfBillRow` (Task 1), `STATEMENT_OF_BILLS_COLUMNS`/`StatementOfBillColumnKey` (Task 2), `bucketBillingStatus` from `src/lib/constants/status.ts` (existing).
- Produces: `type StatementOfBillColumnFilter = { columnKey; type; value }`, `type StatementOfBillFilterCriteria = { search; columnFilters; dateFrom?; dateTo?; tankerNo? }`, `filterStatementOfBills(rows, criteria): StatementOfBillRow[]`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/statement-of-bills/filter-statement-of-bills.test.ts
import { describe, expect, it } from "vitest";
import { filterStatementOfBills } from "./filter-statement-of-bills";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "B-1", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: null, tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 0, payment_status: "Payment Pending",
    payment_details: null, linked_bill_id: null, linked_bill_type: null,
    ...overrides,
  };
}

describe("filterStatementOfBills", () => {
  const rows = [
    buildRow({ id: "a", bill_no: "IOCL-100", party_name: "Acme Traders", tanker_no: "MH-01-AB-1234", payment_status: "Payment Pending" }),
    buildRow({ id: "b", bill_no: "IOCL-200", party_name: "Beta Logistics", tanker_no: "MH-02-CD-5678", payment_status: "Partial Paid" }),
    buildRow({ id: "c", bill_no: "IOCL-300", party_name: "Gamma Freight", tanker_no: "MH-01-AB-1234", payment_status: "Payment Received" }),
  ];

  it("matches search across bill no, party name, tanker no", () => {
    const result = filterStatementOfBills(rows, { search: "beta", columnFilters: [] });
    expect(result.map((r) => r.id)).toEqual(["b"]);
  });

  it("filters by tanker no", () => {
    const result = filterStatementOfBills(rows, { search: "", columnFilters: [], tankerNo: "MH-01-AB-1234" });
    expect(result.map((r) => r.id)).toEqual(["a", "c"]);
  });

  it("filters by payment status column filter using bucketed tone, not raw string", () => {
    const result = filterStatementOfBills(rows, {
      search: "",
      columnFilters: [{ columnKey: "payment_status", type: "enum", value: "partial" }],
    });
    expect(result.map((r) => r.id)).toEqual(["b"]);
  });

  it("date-range filters on loading_date, falling back to bill_date when loading_date is blank", () => {
    const withBlankLoadingDate = [
      buildRow({ id: "x", loading_date: null, bill_date: "2026-02-01" }),
      buildRow({ id: "y", loading_date: "2026-02-15", bill_date: "2026-01-01" }),
    ];
    const result = filterStatementOfBills(withBlankLoadingDate, {
      search: "",
      columnFilters: [],
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    expect(result.map((r) => r.id)).toEqual(["x", "y"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/statement-of-bills/filter-statement-of-bills.test.ts`
Expected: FAIL with "Cannot find module './filter-statement-of-bills'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/statement-of-bills/filter-statement-of-bills.ts
import { bucketBillingStatus } from "@/lib/constants/status";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnFilterType,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

const STATEMENT_OF_BILLS_SEARCH_FIELDS: (keyof StatementOfBillRow)[] = [
  "bill_no",
  "tanker_no",
  "from_location",
  "to_location",
  "product",
  "party_name",
  "lr_runsheet_no",
];

export type StatementOfBillColumnFilter = {
  columnKey: StatementOfBillColumnKey;
  type: StatementOfBillColumnFilterType;
  value: string;
};

export type StatementOfBillFilterCriteria = {
  search: string;
  columnFilters: StatementOfBillColumnFilter[];
  dateFrom?: string;
  dateTo?: string;
  tankerNo?: string;
};

function matchesSearch(row: StatementOfBillRow, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return STATEMENT_OF_BILLS_SEARCH_FIELDS.some((field) =>
    String(row[field] ?? "").toLowerCase().includes(normalized),
  );
}

function matchesTankerNo(row: StatementOfBillRow, tankerNo: string | undefined): boolean {
  if (!tankerNo) return true;
  return row.tanker_no === tankerNo;
}

function resolveColumnFieldValue(row: StatementOfBillRow, columnKey: StatementOfBillColumnKey): string {
  const column = STATEMENT_OF_BILLS_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column) return "";
  return String(row[column.field] ?? "");
}

function matchesTextFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  const normalized = filter.value.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return resolveColumnFieldValue(row, filter.columnKey).toLowerCase().includes(normalized);
}

function matchesEnumFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  if (filter.value.length === 0) return true;
  return bucketBillingStatus(resolveColumnFieldValue(row, filter.columnKey)) === filter.value;
}

const COLUMN_FILTER_MATCHERS: Record<
  StatementOfBillColumnFilterType,
  (row: StatementOfBillRow, filter: StatementOfBillColumnFilter) => boolean
> = {
  text: matchesTextFilter,
  enum: matchesEnumFilter,
  "date-range": matchesTextFilter,
};

function matchesColumnFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  return COLUMN_FILTER_MATCHERS[filter.type](row, filter);
}

function resolveEffectiveDate(row: StatementOfBillRow): string | null {
  return row.loading_date ?? row.bill_date;
}

function matchesDateRange(row: StatementOfBillRow, dateFrom: string | undefined, dateTo: string | undefined): boolean {
  if (!dateFrom && !dateTo) return true;
  const effectiveDate = resolveEffectiveDate(row);
  if (!effectiveDate) return false;
  if (dateFrom && effectiveDate < dateFrom) return false;
  if (dateTo && effectiveDate > dateTo) return false;
  return true;
}

export function filterStatementOfBills(
  rows: StatementOfBillRow[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillRow[] {
  return rows.filter(
    (row) =>
      matchesSearch(row, criteria.search) &&
      matchesTankerNo(row, criteria.tankerNo) &&
      matchesDateRange(row, criteria.dateFrom, criteria.dateTo) &&
      criteria.columnFilters.every((filter) => matchesColumnFilter(row, filter)),
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/statement-of-bills/filter-statement-of-bills.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/statement-of-bills/filter-statement-of-bills.ts src/lib/statement-of-bills/filter-statement-of-bills.test.ts
git commit -m "feat: add Statement of Bills filter logic"
```

---

### Task 5: `StatementOfBillsTable` component

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-table.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-table.test.tsx`

**Interfaces:**
- Consumes: `StatementOfBillRow` (Task 1), `STATEMENT_OF_BILLS_COLUMNS`/`StatementOfBillColumnKey`/`StatementOfBillColumnDefinition` (Task 2), `formatDisplayDate` (Task 3), `formatCurrency` from `src/lib/format-currency.ts` (existing), `bucketBillingStatus`/`BILLING_STATUS_BADGE_VARIANT`/`BILLING_STATUS_LABEL` from `src/lib/constants/status.ts` (existing), shadcn `Table`/`TableCellMono`/`Badge` primitives (existing, same imports as `EntriesTable`).
- Produces: `StatementOfBillsTable({ rows, visibleColumnKeys }: StatementOfBillsTableProps)`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/statement-of-bills/statement-of-bills-table.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "IOCL-100", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: "LR-9", tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme Traders",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 2500, payment_status: "Partial Paid",
    payment_details: null, linked_bill_id: null, linked_bill_type: null,
    ...overrides,
  };
}

describe("StatementOfBillsTable", () => {
  it("renders only the visible columns' cell content", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({})]}
        visibleColumnKeys={["bill_no", "party_name", "bill_value", "payment_status"]}
      />,
    );

    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("Acme Traders")).toBeInTheDocument();
    expect(screen.queryByText("Vashi")).not.toBeInTheDocument();
  });

  it("formats a date column as DD.MM.YYYY", () => {
    render(<StatementOfBillsTable rows={[buildRow({})]} visibleColumnKeys={["bill_date"]} />);
    expect(screen.getByText("10.01.2026")).toBeInTheDocument();
  });

  it("renders payment status as a bucketed badge with 'Partial' tone, not 'Paid'", () => {
    render(<StatementOfBillsTable rows={[buildRow({ payment_status: "Partial Paid" })]} visibleColumnKeys={["payment_status"]} />);
    expect(screen.getByText("Partial")).toBeInTheDocument();
  });

  it("renders an empty state when there are no rows", () => {
    render(<StatementOfBillsTable rows={[]} visibleColumnKeys={["bill_no"]} />);
    expect(screen.getByText(/no statement of bills rows/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-table.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-table'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/statement-of-bills/statement-of-bills-table.tsx
"use client";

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
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnDefinition,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import { cn } from "@/lib/utils";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

const EMPTY_STATE_MESSAGE = "No Statement of Bills rows match the current filters.";

type StatementOfBillsTableProps = {
  rows: StatementOfBillRow[];
  visibleColumnKeys: StatementOfBillColumnKey[];
};

function isRightAligned(definition: StatementOfBillColumnDefinition): boolean {
  return definition.kind === "number" || definition.kind === "money";
}

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

function renderCellContent(row: StatementOfBillRow, definition: StatementOfBillColumnDefinition) {
  const rawValue = row[definition.field];

  if (definition.kind === "date") return formatDisplayDate(rawValue as string | null);
  if (definition.kind === "money") return formatCurrency((rawValue as number | null) ?? 0);
  if (definition.kind === "enum") return <StatusBadge status={String(rawValue ?? "")} />;
  return rawValue ?? "";
}

export function StatementOfBillsTable({ rows, visibleColumnKeys }: StatementOfBillsTableProps) {
  const renderColumns = STATEMENT_OF_BILLS_COLUMNS.filter((column) => visibleColumnKeys.includes(column.key));

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {renderColumns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    isRightAligned(column) && "text-right",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={renderColumns.length} className="py-8 text-center text-muted-foreground">
                  {EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                  {renderColumns.map((column) => {
                    const alignRight = isRightAligned(column);
                    const CellComponent = alignRight ? TableCellMono : TableCell;
                    return (
                      <CellComponent key={column.key} className={cn(alignRight && "text-right")}>
                        {renderCellContent(row, column)}
                      </CellComponent>
                    );
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-table.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-table.tsx src/components/statement-of-bills/statement-of-bills-table.test.tsx
git commit -m "feat: add Statement of Bills table component"
```

---

### Task 6: Column-visibility popover (`StatementOfBillsColumnsPopover`)

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-columns-popover.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-columns-popover.test.tsx`

**Interfaces:**
- Consumes: `STATEMENT_OF_BILLS_COLUMNS`/`StatementOfBillColumnKey` (Task 2), shadcn `Popover`/`Checkbox`/`Button`/`Input` primitives (existing, same as `ColumnVisibilityPopover`).
- Produces: `StatementOfBillsColumnsPopover({ visibleColumnKeys, onVisibleColumnKeysChange }: StatementOfBillsColumnsPopoverProps)`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/statement-of-bills/statement-of-bills-columns-popover.test.tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsColumnsPopover } from "./statement-of-bills-columns-popover";

describe("StatementOfBillsColumnsPopover", () => {
  it("opens to show all 25 column labels as checkboxes", () => {
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    expect(screen.getByText("Bill Value")).toBeInTheDocument();
    expect(screen.getByText("Payment Details")).toBeInTheDocument();
  });

  it("toggling an unchecked column calls onVisibleColumnKeysChange with it added", () => {
    const onChange = vi.fn();
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /party's name/i }));
    expect(onChange).toHaveBeenCalledWith(["bill_no", "party_name"]);
  });

  it("toggling a checked column calls onVisibleColumnKeysChange with it removed", () => {
    const onChange = vi.fn();
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no", "party_name"]} onVisibleColumnKeysChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /party's name/i }));
    expect(onChange).toHaveBeenCalledWith(["bill_no"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-columns-popover.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-columns-popover'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/statement-of-bills/statement-of-bills-columns-popover.tsx
"use client";

import { useState } from "react";
import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";

const COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
const COLUMNS_POPOVER_TITLE = "Visible columns";
const COLUMNS_POPOVER_SEARCH_PLACEHOLDER = "Filter columns...";

type StatementOfBillsColumnsPopoverProps = {
  visibleColumnKeys: StatementOfBillColumnKey[];
  onVisibleColumnKeysChange: (keys: StatementOfBillColumnKey[]) => void;
};

export function StatementOfBillsColumnsPopover({
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: StatementOfBillsColumnsPopoverProps) {
  const [search, setSearch] = useState("");

  const filteredColumns = STATEMENT_OF_BILLS_COLUMNS.filter((column) =>
    column.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function toggleColumn(key: StatementOfBillColumnKey) {
    const isVisible = visibleColumnKeys.includes(key);
    onVisibleColumnKeysChange(
      isVisible ? visibleColumnKeys.filter((current) => current !== key) : [...visibleColumnKeys, key],
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Columns3 className="size-3.5" />
          {COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {COLUMNS_POPOVER_TITLE}
        </p>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
          className="mb-2"
        />
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {filteredColumns.map((column) => (
            <label key={column.key} className="flex items-center gap-2 px-1 py-1 text-sm">
              <Checkbox
                checked={visibleColumnKeys.includes(column.key)}
                onCheckedChange={() => toggleColumn(column.key)}
                aria-label={column.label}
              />
              {column.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-columns-popover.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-columns-popover.tsx src/components/statement-of-bills/statement-of-bills-columns-popover.test.tsx
git commit -m "feat: add Statement of Bills column-visibility popover"
```

---

### Task 7: `StatementOfBillsToolbar` component

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-toolbar.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-toolbar.test.tsx`

**Interfaces:**
- Consumes: `StatementOfBillsColumnsPopover` (Task 6), `PanelSectionCard` from `src/components/entries/panel-section-card.tsx` (existing, reused as-is), `Input`/`Select`/`Popover` shadcn primitives, `ENTRIES_FILTER_STATUS_OPTIONS`-equivalent built locally from `BILLING_STATUS`/`BILLING_STATUS_LABEL`.
- Produces: `StatementOfBillsToolbar({ search, onSearchChange, tankerNoFilter, onTankerNoFilterChange, knownTankerNos, paymentStatusFilter, onPaymentStatusFilterChange, dateFrom, dateTo, onDateRangeChange, visibleColumnKeys, onVisibleColumnKeysChange }: StatementOfBillsToolbarProps)`.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/statement-of-bills/statement-of-bills-toolbar.test.tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsToolbar } from "./statement-of-bills-toolbar";

const noop = () => {};

describe("StatementOfBillsToolbar", () => {
  it("calls onSearchChange as the user types in the search box", () => {
    const onSearchChange = vi.fn();
    render(
      <StatementOfBillsToolbar
        search="" onSearchChange={onSearchChange}
        tankerNoFilter="" onTankerNoFilterChange={noop} knownTankerNos={["MH-01-AB-1234"]}
        paymentStatusFilter="all" onPaymentStatusFilterChange={noop}
        dateFrom="" dateTo="" onDateRangeChange={noop}
        visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={noop}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: "acme" } });
    expect(onSearchChange).toHaveBeenCalledWith("acme");
  });

  it("renders the Columns popover trigger", () => {
    render(
      <StatementOfBillsToolbar
        search="" onSearchChange={noop}
        tankerNoFilter="" onTankerNoFilterChange={noop} knownTankerNos={[]}
        paymentStatusFilter="all" onPaymentStatusFilterChange={noop}
        dateFrom="" dateTo="" onDateRangeChange={noop}
        visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={noop}
      />,
    );
    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-toolbar.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-toolbar'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/statement-of-bills/statement-of-bills-toolbar.tsx
"use client";

import { Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { StatementOfBillsColumnsPopover } from "./statement-of-bills-columns-popover";
import { BILLING_STATUS, BILLING_STATUS_LABEL, type BillingStatus } from "@/lib/constants/status";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";

export const STATEMENT_OF_BILLS_STATUS_FILTER_ALL = "all" as const;
export type StatementOfBillsStatusFilterValue = typeof STATEMENT_OF_BILLS_STATUS_FILTER_ALL | BillingStatus;

const SEARCH_PLACEHOLDER = "Search bill no, party, product, tanker no, route...";
const TANKER_FILTER_ALL_LABEL = "All tankers";
const STATUS_FILTER_OPTIONS: { value: StatementOfBillsStatusFilterValue; label: string }[] = [
  { value: STATEMENT_OF_BILLS_STATUS_FILTER_ALL, label: "All" },
  { value: BILLING_STATUS.PAID, label: BILLING_STATUS_LABEL[BILLING_STATUS.PAID] },
  { value: BILLING_STATUS.PARTIAL, label: BILLING_STATUS_LABEL[BILLING_STATUS.PARTIAL] },
  { value: BILLING_STATUS.PENDING, label: BILLING_STATUS_LABEL[BILLING_STATUS.PENDING] },
];

type StatementOfBillsToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  tankerNoFilter: string;
  onTankerNoFilterChange: (value: string) => void;
  knownTankerNos: string[];
  paymentStatusFilter: StatementOfBillsStatusFilterValue;
  onPaymentStatusFilterChange: (value: StatementOfBillsStatusFilterValue) => void;
  dateFrom: string;
  dateTo: string;
  onDateRangeChange: (range: { dateFrom: string; dateTo: string }) => void;
  visibleColumnKeys: StatementOfBillColumnKey[];
  onVisibleColumnKeysChange: (keys: StatementOfBillColumnKey[]) => void;
};

export function StatementOfBillsToolbar({
  search,
  onSearchChange,
  tankerNoFilter,
  onTankerNoFilterChange,
  knownTankerNos,
  paymentStatusFilter,
  onPaymentStatusFilterChange,
  dateFrom,
  dateTo,
  onDateRangeChange,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: StatementOfBillsToolbarProps) {
  return (
    <PanelSectionCard icon={Filter} title="Filters">
      <div className="flex flex-wrap items-center gap-2.5">
        <Input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={SEARCH_PLACEHOLDER}
          className="min-w-64 flex-1"
        />

        <Select value={tankerNoFilter || STATEMENT_OF_BILLS_STATUS_FILTER_ALL} onValueChange={(value) => onTankerNoFilterChange(value === STATEMENT_OF_BILLS_STATUS_FILTER_ALL ? "" : value)}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder={TANKER_FILTER_ALL_LABEL} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={STATEMENT_OF_BILLS_STATUS_FILTER_ALL}>{TANKER_FILTER_ALL_LABEL}</SelectItem>
            {knownTankerNos.map((tankerNo) => (
              <SelectItem key={tankerNo} value={tankerNo}>{tankerNo}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={paymentStatusFilter} onValueChange={(value) => onPaymentStatusFilterChange(value as StatementOfBillsStatusFilterValue)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUS_FILTER_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Input
          type="date"
          value={dateFrom}
          onChange={(event) => onDateRangeChange({ dateFrom: event.target.value, dateTo })}
          className="w-40"
          aria-label="Date from"
        />
        <Input
          type="date"
          value={dateTo}
          onChange={(event) => onDateRangeChange({ dateFrom, dateTo: event.target.value })}
          className="w-40"
          aria-label="Date to"
        />

        <StatementOfBillsColumnsPopover
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={onVisibleColumnKeysChange}
        />
      </div>
    </PanelSectionCard>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-toolbar.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-toolbar.tsx src/components/statement-of-bills/statement-of-bills-toolbar.test.tsx
git commit -m "feat: add Statement of Bills filter toolbar"
```

---

### Task 8: `StatementOfBillsSection` (client state container) + wiring into the Entries sub-tab

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-section.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-section.test.tsx`
- Modify: `src/app/(shell)/entries/page.tsx` (fetch `getActiveStatementOfBillRows()` alongside shipments, pass down)
- Modify: `src/app/(shell)/entries/entries-page-client.tsx` (replace the `"Coming in Phase 5."` stub with `<StatementOfBillsSection rows={statementOfBillRows} />`)

**Interfaces:**
- Consumes: `StatementOfBillsToolbar` (Task 7), `StatementOfBillsTable` (Task 5), `filterStatementOfBills` (Task 4), `DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS` (Task 2), `useLocalStorageState` from `src/lib/hooks/use-local-storage-state.ts` (existing), `StatementOfBillRow` (Task 1), `getActiveStatementOfBillRows` (Task 1).
- Produces: `StatementOfBillsSection({ rows: StatementOfBillRow[] }: StatementOfBillsSectionProps)`, a new `STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY` constant.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/statement-of-bills/statement-of-bills-section.test.tsx
import { render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { StatementOfBillsSection } from "./statement-of-bills-section";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "IOCL-100", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: null, tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme Traders",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 0, payment_status: "Payment Pending",
    payment_details: null, linked_bill_id: null, linked_bill_type: null,
    ...overrides,
  };
}

describe("StatementOfBillsSection", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders rows from the table and filters them by search", () => {
    render(
      <StatementOfBillsSection
        rows={[
          buildRow({ id: "a", party_name: "Acme Traders" }),
          buildRow({ id: "b", party_name: "Beta Logistics" }),
        ]}
      />,
    );

    expect(screen.getByText("Acme Traders")).toBeInTheDocument();
    expect(screen.getByText("Beta Logistics")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: "beta" } });

    expect(screen.queryByText("Acme Traders")).not.toBeInTheDocument();
    expect(screen.getByText("Beta Logistics")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-section'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/statement-of-bills/statement-of-bills-section.tsx
"use client";

import { useMemo, useState } from "react";
import { StatementOfBillsToolbar, STATEMENT_OF_BILLS_STATUS_FILTER_ALL, type StatementOfBillsStatusFilterValue } from "./statement-of-bills-toolbar";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { filterStatementOfBills } from "@/lib/statement-of-bills/filter-statement-of-bills";
import { DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export const STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY = "statement-of-bills-visible-columns";

type StatementOfBillsSectionProps = {
  rows: StatementOfBillRow[];
};

export function StatementOfBillsSection({ rows }: StatementOfBillsSectionProps) {
  const [search, setSearch] = useState("");
  const [tankerNoFilter, setTankerNoFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<StatementOfBillsStatusFilterValue>(
    STATEMENT_OF_BILLS_STATUS_FILTER_ALL,
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<StatementOfBillColumnKey[]>(
    STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY,
    DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS,
  );

  const knownTankerNos = useMemo(
    () => Array.from(new Set(rows.map((row) => row.tanker_no).filter((value): value is string => Boolean(value)))),
    [rows],
  );

  const filteredRows = useMemo(
    () =>
      filterStatementOfBills(rows, {
        search,
        columnFilters:
          paymentStatusFilter === STATEMENT_OF_BILLS_STATUS_FILTER_ALL
            ? []
            : [{ columnKey: "payment_status", type: "enum", value: paymentStatusFilter }],
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        tankerNo: tankerNoFilter || undefined,
      }),
    [rows, search, paymentStatusFilter, dateFrom, dateTo, tankerNoFilter],
  );

  return (
    <div className="flex flex-col gap-4">
      <StatementOfBillsToolbar
        search={search}
        onSearchChange={setSearch}
        tankerNoFilter={tankerNoFilter}
        onTankerNoFilterChange={setTankerNoFilter}
        knownTankerNos={knownTankerNos}
        paymentStatusFilter={paymentStatusFilter}
        onPaymentStatusFilterChange={setPaymentStatusFilter}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateRangeChange={({ dateFrom: nextFrom, dateTo: nextTo }) => {
          setDateFrom(nextFrom);
          setDateTo(nextTo);
        }}
        visibleColumnKeys={visibleColumnKeys}
        onVisibleColumnKeysChange={setVisibleColumnKeys}
      />

      <StatementOfBillsTable rows={filteredRows} visibleColumnKeys={visibleColumnKeys} />
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: PASS (1 test)

- [ ] **Step 5: Wire into the Entries sub-tab**

Read `src/app/(shell)/entries/page.tsx` in full first (to match its exact existing `Promise.all`/prop-passing shape), then:
- Add `getActiveStatementOfBillRows` to its imports from `@/lib/supabase/queries/statement-of-bills`.
- Fetch it alongside the existing shipments/lookups fetch (extend the existing `Promise.all` rather than adding a second sequential await).
- Pass the result as a new `statementOfBillRows: StatementOfBillRow[]` prop into `<EntriesPageClient>`.

In `src/app/(shell)/entries/entries-page-client.tsx`:
- Add `statementOfBillRows: StatementOfBillRow[]` to `EntriesPageClientProps` and destructure it.
- Import `StatementOfBillsSection` from `@/components/statement-of-bills/statement-of-bills-section`.
- Replace line 227 (`<p className="p-8 text-muted-foreground">Coming in Phase 5.</p>`) with `<StatementOfBillsSection rows={statementOfBillRows} />`.

- [ ] **Step 6: Run the full test suite**

Run: `npm test`
Expected: all tests pass, including the new ones and every pre-existing test unchanged.

- [ ] **Step 7: Run typecheck and lint**

```bash
npx tsc --noEmit
npm run lint
```

Expected: both clean, or only the pre-existing unrelated lint errors already noted across prior phases (`use-entry-form.ts`, `use-local-storage-state.ts`).

- [ ] **Step 8: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-section.tsx src/components/statement-of-bills/statement-of-bills-section.test.tsx src/app/\(shell\)/entries/page.tsx src/app/\(shell\)/entries/entries-page-client.tsx
git commit -m "feat: wire Statement of Bills table into the Entries sub-tab"
```

---

### Task 9: Manual browser verification

**Files:** None (verification only).

- [ ] **Step 1: Start the dev server and log in**

```bash
npm run dev
```

Log in as the `admin` test account, navigate to `/entries`, and switch to the "Statement of Bills" sub-tab.

- [ ] **Step 2: Verify the table renders real data**

Confirm the table shows real rows from the live `statement_of_bills` table (0 rows is expected and fine — sub-plan 1 seeded no SoB rows, only option pools — verify the empty state message renders correctly if so).

- [ ] **Step 3: Verify the column picker**

Open the Columns popover, confirm all 25 columns are listed and searchable, toggle a column off and on, confirm the table's visible columns update immediately and persist across a page reload (via `localStorage`).

- [ ] **Step 4: Verify filters**

If any live SoB rows exist (or after sub-plan 2B ships Add Row, revisit this step then): type into search, pick a tanker no, pick a payment status, set a date range, and confirm the row set narrows correctly each time and un-narrows when a filter is cleared.

- [ ] **Step 5: Verify Daily Loading is unaffected**

Switch back to the Daily Loading sub-tab and confirm its table, filters, export, and New Entry flow all still work exactly as before — this sub-plan must not regress Daily Loading.

---

## Self-Review Notes

- **Spec coverage:** Full 25-column table in spec §11.2 order ✓ (Task 2, verified Task 5); separate column-visibility picker, distinct from Daily Loading's export picker ✓ (Task 6, per §4.B "a separate, second column-picker implementation"); date-range filter on Loading Date falling back to Bill Date ✓ (Task 4's `resolveEffectiveDate`); Tanker No. single-select filter ✓ (Task 7); Payment Status filter, built from `bucketBillingStatus` (not a fixed enum, but bucketed the same way Daily Loading's is — matches spec §4.B "single-select, built from distinct values present" in spirit while reusing the already-fixed tone logic) ✓ (Task 4, Task 7); reuses the already-fixed "partial checked before paid" bucketing (spec §12 bug) rather than reimplementing it ✓ (Task 4, Task 5 both import `bucketBillingStatus` directly); canonical date storage already fixed at the schema layer (sub-plan 1) and formatted only at display time here, not restored (spec §4.B/§10.12/§12) ✓ (Task 3, Task 5).
- **Explicitly deferred to sub-plan 2B** (confirmed out of scope for this plan): manual "+ Add Row", Export CSV/Excel/JSON/copy, Print, Update Payment / row delete, two-way bill sync. None of these are implemented or stubbed with dead code in this plan — the sub-tab is read/filter-only until 2B lands.
- **Placeholder scan:** no TBD/TODO/"add appropriate X" phrasing; every step has runnable code. The one explicit deferral (Task 9 Step 4, "revisit after sub-plan 2B") is a legitimate verification-sequencing note tied to Add Row not existing yet in this plan, not an unfinished implementation step.
- **Type/name consistency:** `StatementOfBillRow` (Task 1) reused verbatim through Tasks 2, 4, 5, 6, 8; `StatementOfBillColumnKey`/`StatementOfBillColumnDefinition`/`STATEMENT_OF_BILLS_COLUMNS` (Task 2) reused verbatim through Tasks 4, 5, 6, 7, 8; `filterStatementOfBills`/`StatementOfBillFilterCriteria`/`StatementOfBillColumnFilter` (Task 4) match the shape consumed in Task 8; `StatementOfBillsToolbar`'s prop names match exactly what `StatementOfBillsSection` passes in Task 8; `DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS` (Task 2) is the only default used for `useLocalStorageState` in Task 8, no second default introduced.
