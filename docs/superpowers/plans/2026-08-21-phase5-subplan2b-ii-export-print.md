# Phase 5 Sub-plan 2B-ii — Export/Print (Statement of Bills) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Statement of Bills (SoB) sub-tab an Export/Print affordance — CSV, XLSX, JSON, copy-to-clipboard, and browser Print — that all act on the same filtered-rows + visible-columns set the on-screen table is already showing.

**Architecture:** Mirror Entries' export pattern (`build-export-rows.ts` / `shipment-csv.ts` / `shipment-json.ts` / `export-shipments-xlsx.ts` / `export-columns-dialog.tsx` / `entries-print-view.tsx`) into a parallel `statement-of-bills` set. The key structural difference: Entries' filter/column-visibility state lives in the *page* client, so its export dialog is wired at the page level. SoB's filter/column-visibility state already lives inside `StatementOfBillsSection` (`src/components/statement-of-bills/statement-of-bills-section.tsx`), so the export dialog, print view, and their trigger button are wired **inside that section component**, not lifted to `entries-page-client.tsx`. This keeps `StatementOfBillsSection` as the single owner of SoB state, consistent with how it already owns filters and the Add Row dialog.

**Tech Stack:** Next.js App Router, TypeScript, React, `papaparse` (CSV), `exceljs` (XLSX, existing dependency — already used by `export-shipments-xlsx.ts`), Vitest + Testing Library.

## Global Constraints

- All five export formats (CSV, XLSX, copy, JSON, print) narrow to the **same filtered + visible-column row set** — this is SoB-specific and deliberately diverges from Entries' JSON export (which serializes full unfiltered records). Source: design doc scope decision 4.
- No new dependencies — `papaparse` and `exceljs` are already installed and used by the Entries export path.
- Money columns (`kind: "money"`) render via `formatCurrency` in the on-screen table; export rows must match that same formatted display, not raw numbers, so a downloaded file looks like what the user just filtered on screen.
- Enum column (`payment_status`, `kind: "enum"`) renders via `BILLING_STATUS_LABEL[bucketBillingStatus(...)]` on screen; export must use the same bucketed label, not the raw stored string.
- Every new module/component gets a colocated test in the same task, per CLAUDE.md's testing policy. Full suite + `tsc`/lint must stay clean at the end of each task group.
- No changes to Entries' own export dialog, column picker, or print view — this is a fully separate implementation, matching 2A's precedent of a separate SoB columns popover.
- No new "Trash PIN" or PIN-based gating anywhere — not applicable to this sub-plan (no delete work here), but keep in mind this codebase has fully removed PIN prompts.

---

## Checkpoint note

This sub-plan has two natural checkpoints, per the design doc's own call-out: **Group A** (pure row-building + CSV/JSON — client-only, no UI) and **Group B** (XLSX server action + print view + dialog + section wiring). If context is running low after Group A, stop there and resume Group B in a fresh session — Group A's output (`build-export-rows.ts`, `statement-of-bill-csv.ts`, `statement-of-bill-json.ts`) is a self-contained, independently tested unit that Group B consumes but does not modify.

---

## Group A — Row building, CSV, JSON

### Task 1: Export row builder (`filterStatementOfBillsForExport`, `buildStatementOfBillExportRows`)

**Files:**
- Create: `src/lib/statement-of-bills/build-export-rows.ts`
- Test: `src/lib/statement-of-bills/build-export-rows.test.ts`

**Interfaces:**
- Consumes: `STATEMENT_OF_BILLS_COLUMNS`, `StatementOfBillColumnKey`, `StatementOfBillColumnDefinition` from `@/lib/constants/statement-of-bills-columns`; `StatementOfBillRow` from `@/lib/supabase/queries/statement-of-bills`; `filterStatementOfBills`, `StatementOfBillFilterCriteria` from `@/lib/statement-of-bills/filter-statement-of-bills`; `formatCurrency` from `@/lib/format-currency`; `bucketBillingStatus`, `BILLING_STATUS_LABEL` from `@/lib/constants/status`.
- Produces: `type StatementOfBillExportRow = Partial<Record<StatementOfBillColumnKey, string>>`; `function filterStatementOfBillsForExport(rows: StatementOfBillRow[], criteria: StatementOfBillFilterCriteria): StatementOfBillRow[]`; `function buildStatementOfBillExportRows(rows: StatementOfBillRow[], selectedColumnKeys: StatementOfBillColumnKey[], criteria: StatementOfBillFilterCriteria): StatementOfBillExportRow[]`. Task 2 (CSV) and Task 3 (JSON) and later Group B tasks (XLSX, print view, section wiring) all import `StatementOfBillExportRow` and call `buildStatementOfBillExportRows`.

Note: unlike Entries' `ExportRow` (`string | number`), every SoB export cell is pre-formatted to a **display string** — money via `formatCurrency`, dates via existing display formatting, enum via `BILLING_STATUS_LABEL` — because SoB's on-screen table already formats every cell this way and export must match it (see Global Constraints).

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/statement-of-bills/build-export-rows.test.ts
import { describe, expect, it } from "vitest";
import { buildStatementOfBillExportRows, filterStatementOfBillsForExport } from "./build-export-rows";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow> = {}): StatementOfBillRow {
  return {
    id: "row-1",
    pmt_status: null,
    bill_no: "IOCL-100",
    bill_date: "2026-01-10",
    loading_date: "2026-01-08",
    lr_runsheet_no: null,
    tanker_no: "MH-01-AB-1234",
    from_location: "Vashi",
    to_location: "Pune",
    product: "Diesel",
    party_name: "Acme Traders",
    loaded_qty: 100,
    unloaded_qty: 98,
    shortage_qty: 2,
    rate_rs: 50,
    bill_value: 5000,
    detention_charges: 0,
    advance: 0,
    advance_details: null,
    tds_amt: 0,
    shortage_amt: 100,
    commission_amt: 0,
    amount_diff: 0,
    amt_received: 0,
    payment_status: "Payment Pending",
    payment_details: null,
    linked_bill_id: null,
    linked_bill_type: null,
    ...overrides,
  };
}

describe("filterStatementOfBillsForExport", () => {
  it("filters by inclusive date range on the effective date", () => {
    const rows = [
      buildRow({ id: "1", loading_date: "2026-07-31" }),
      buildRow({ id: "2", loading_date: "2026-08-01" }),
      buildRow({ id: "3", loading_date: "2026-08-15" }),
      buildRow({ id: "4", loading_date: "2026-08-16" }),
    ];
    const filtered = filterStatementOfBillsForExport(rows, {
      search: "",
      columnFilters: [],
      dateFrom: "2026-08-01",
      dateTo: "2026-08-15",
    });
    expect(filtered.map((row) => row.id)).toEqual(["2", "3"]);
  });

  it("filters by exact tankerNo match", () => {
    const rows = [
      buildRow({ id: "1", tanker_no: "MH-01-AB-1234" }),
      buildRow({ id: "2", tanker_no: "MH-02-CD-5678" }),
    ];
    const filtered = filterStatementOfBillsForExport(rows, {
      search: "",
      columnFilters: [],
      tankerNo: "MH-02-CD-5678",
    });
    expect(filtered.map((row) => row.id)).toEqual(["2"]);
  });
});

describe("buildStatementOfBillExportRows", () => {
  it("only includes the selected columns as keys", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow()],
      ["bill_no", "bill_value"],
      { search: "", columnFilters: [] },
    );
    expect(Object.keys(rows[0])).toEqual(["bill_no", "bill_value"]);
  });

  it("formats money columns the same way the on-screen table does", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ bill_value: 5000 })],
      ["bill_value"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].bill_value).toBe("₹5,000.00");
  });

  it("formats the enum payment_status column via the bucketed label", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ payment_status: "Partial Paid" })],
      ["payment_status"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].payment_status).toBe("Partial Paid");
  });

  it("leaves null text/number fields as an empty string", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ lr_runsheet_no: null })],
      ["lr_runsheet_no"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].lr_runsheet_no).toBe("");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/statement-of-bills/build-export-rows.test.ts`
Expected: FAIL with "Cannot find module './build-export-rows'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/statement-of-bills/build-export-rows.ts
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import { filterStatementOfBills, type StatementOfBillFilterCriteria } from "./filter-statement-of-bills";
import { formatCurrency } from "@/lib/format-currency";
import { bucketBillingStatus, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export type StatementOfBillExportRow = Partial<Record<StatementOfBillColumnKey, string>>;

export function filterStatementOfBillsForExport(
  rows: StatementOfBillRow[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillRow[] {
  return filterStatementOfBills(rows, criteria);
}

function formatExportCellValue(row: StatementOfBillRow, columnKey: StatementOfBillColumnKey): string {
  const column = STATEMENT_OF_BILLS_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column) return "";

  const rawValue = row[column.field];

  if (column.kind === "money") return formatCurrency((rawValue as number | null) ?? null);
  if (column.kind === "enum") return BILLING_STATUS_LABEL[bucketBillingStatus(String(rawValue ?? ""))];
  return rawValue === null || rawValue === undefined ? "" : String(rawValue);
}

export function buildStatementOfBillExportRows(
  rows: StatementOfBillRow[],
  selectedColumnKeys: StatementOfBillColumnKey[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillExportRow[] {
  const filtered = filterStatementOfBillsForExport(rows, criteria);

  return filtered.map((row) => {
    const exportRow: StatementOfBillExportRow = {};
    for (const columnKey of selectedColumnKeys) {
      exportRow[columnKey] = formatExportCellValue(row, columnKey);
    }
    return exportRow;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/statement-of-bills/build-export-rows.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/statement-of-bills/build-export-rows.ts src/lib/statement-of-bills/build-export-rows.test.ts
git commit -m "feat: add Statement of Bills export row builder"
```

---

### Task 2: CSV export (`statementOfBillsToCsv`)

**Files:**
- Create: `src/lib/statement-of-bills/statement-of-bill-csv.ts`
- Test: `src/lib/statement-of-bills/statement-of-bill-csv.test.ts`

**Interfaces:**
- Consumes: `Papa` from `papaparse`; `STATEMENT_OF_BILLS_COLUMNS`, `StatementOfBillColumnKey` from `@/lib/constants/statement-of-bills-columns`; `StatementOfBillExportRow` from `./build-export-rows` (Task 1).
- Produces: `function statementOfBillsToCsv(rows: StatementOfBillExportRow[], columnKeys: StatementOfBillColumnKey[]): string`. Group B's export dialog task calls this directly, same call shape as Entries' `shipmentsToCsv`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/statement-of-bills/statement-of-bill-csv.test.ts
import { describe, expect, it } from "vitest";
import { statementOfBillsToCsv } from "./statement-of-bill-csv";

describe("statementOfBillsToCsv", () => {
  it("produces a BOM-prefixed CSV with labeled headers in column order", () => {
    const csv = statementOfBillsToCsv(
      [{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }],
      ["bill_no", "bill_value"],
    );
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("Bill No,Bill Value");
    expect(csv).toContain("IOCL-100");
  });

  it("renders a missing cell as an empty string, not undefined", () => {
    const csv = statementOfBillsToCsv([{ bill_no: "IOCL-100" }], ["bill_no", "bill_value"]);
    const dataLine = csv.split("\r\n")[1] ?? csv.split("\n")[1];
    expect(dataLine).toBe('"IOCL-100",""');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/statement-of-bills/statement-of-bill-csv.test.ts`
Expected: FAIL with "Cannot find module './statement-of-bill-csv'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/statement-of-bills/statement-of-bill-csv.ts
import Papa from "papaparse";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "./build-export-rows";

const CSV_LABEL_BY_KEY = new Map(STATEMENT_OF_BILLS_COLUMNS.map((column) => [column.key, column.label]));

export function statementOfBillsToCsv(
  rows: StatementOfBillExportRow[],
  columnKeys: StatementOfBillColumnKey[],
): string {
  const labels = columnKeys.map((key) => CSV_LABEL_BY_KEY.get(key) ?? key);
  const labeledRows = rows.map((row) => {
    const labeled: Record<string, string> = {};
    for (const key of columnKeys) {
      labeled[CSV_LABEL_BY_KEY.get(key) ?? key] = row[key] ?? "";
    }
    return labeled;
  });

  const csv = Papa.unparse(labeledRows, { columns: labels, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/statement-of-bills/statement-of-bill-csv.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/statement-of-bills/statement-of-bill-csv.ts src/lib/statement-of-bills/statement-of-bill-csv.test.ts
git commit -m "feat: add Statement of Bills CSV export"
```

---

### Task 3: JSON export (`statementOfBillsToJson`)

**Files:**
- Create: `src/lib/statement-of-bills/statement-of-bill-json.ts`
- Test: `src/lib/statement-of-bills/statement-of-bill-json.test.ts`

**Interfaces:**
- Consumes: `StatementOfBillExportRow` from `./build-export-rows` (Task 1).
- Produces: `function statementOfBillsToJson(rows: StatementOfBillExportRow[]): string`. Note this diverges from Entries' `shipmentsToJson` (full raw records) — it takes the already-narrowed export rows, per Global Constraints. Group B's export dialog task calls this directly.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/statement-of-bills/statement-of-bill-json.test.ts
import { describe, expect, it } from "vitest";
import { statementOfBillsToJson } from "./statement-of-bill-json";

describe("statementOfBillsToJson", () => {
  it("serializes the narrowed export rows as indented JSON", () => {
    const json = statementOfBillsToJson([{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }]);
    expect(JSON.parse(json)).toEqual([{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }]);
    expect(json).toContain("\n  ");
  });

  it("serializes an empty row set as an empty array", () => {
    expect(statementOfBillsToJson([])).toBe("[]");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/statement-of-bills/statement-of-bill-json.test.ts`
Expected: FAIL with "Cannot find module './statement-of-bill-json'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/statement-of-bills/statement-of-bill-json.ts
import type { StatementOfBillExportRow } from "./build-export-rows";

const JSON_INDENT_SPACES = 2;

export function statementOfBillsToJson(rows: StatementOfBillExportRow[]): string {
  return JSON.stringify(rows, null, JSON_INDENT_SPACES);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/statement-of-bills/statement-of-bill-json.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/statement-of-bills/statement-of-bill-json.ts src/lib/statement-of-bills/statement-of-bill-json.test.ts
git commit -m "feat: add Statement of Bills JSON export"
```

---

**Checkpoint: Group A complete.** Run the full suite (`npm test`) and `tsc`/lint before proceeding — if this is a good stopping point for the session, stop here and resume Group B fresh.

---

## Group B — XLSX server action, print view, dialog, section wiring

### Task 4: XLSX export server action

**Files:**
- Create: `src/lib/actions/export-statement-of-bills-xlsx.ts`
- Test: `src/lib/actions/export-statement-of-bills-xlsx.test.ts`

**Interfaces:**
- Consumes: `ExcelJS` from `exceljs`; `STATEMENT_OF_BILLS_COLUMNS`, `StatementOfBillColumnKey` from `@/lib/constants/statement-of-bills-columns`; `StatementOfBillExportRow` from `@/lib/statement-of-bills/build-export-rows` (Task 1, Group A).
- Produces: `type ExportStatementOfBillsXlsxResult = { success: true; base64: string } | { success: false; error: string }`; `async function exportStatementOfBillsXlsx(rows: StatementOfBillExportRow[], columnKeys: StatementOfBillColumnKey[]): Promise<ExportStatementOfBillsXlsxResult>`. Task 6 (export dialog) calls this directly, same base64-decode-on-client pattern as `exportShipmentsXlsx`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/actions/export-statement-of-bills-xlsx.test.ts
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportStatementOfBillsXlsx } from "./export-statement-of-bills-xlsx";

describe("exportStatementOfBillsXlsx", () => {
  it("produces a workbook whose header row matches the selected columns' labels", async () => {
    const result = await exportStatementOfBillsXlsx(
      [{ bill_no: "IOCL-100", bill_value: "₹5,000.00" }],
      ["bill_no", "bill_value"],
    );
    expect(result.success).toBe(true);
    if (!result.success) return;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(result.base64, "base64"));
    const worksheet = workbook.worksheets[0];
    expect(worksheet.getRow(1).getCell(1).value).toBe("Bill No");
    expect(worksheet.getRow(1).getCell(2).value).toBe("Bill Value");
    expect(worksheet.getRow(2).getCell(1).value).toBe("IOCL-100");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/actions/export-statement-of-bills-xlsx.test.ts`
Expected: FAIL with "Cannot find module './export-statement-of-bills-xlsx'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/actions/export-statement-of-bills-xlsx.ts
"use server";

import ExcelJS from "exceljs";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "@/lib/statement-of-bills/build-export-rows";

const EXPORT_WORKSHEET_NAME = "Statement of Bills";
const EXPORT_COLUMN_WIDTH = 18;

export type ExportStatementOfBillsXlsxResult =
  | { success: true; base64: string }
  | { success: false; error: string };

export async function exportStatementOfBillsXlsx(
  rows: StatementOfBillExportRow[],
  columnKeys: StatementOfBillColumnKey[],
): Promise<ExportStatementOfBillsXlsxResult> {
  const columns = STATEMENT_OF_BILLS_COLUMNS.filter((column) => columnKeys.includes(column.key));

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);

  worksheet.columns = columns.map((column) => ({
    header: column.label,
    key: column.key,
    width: EXPORT_COLUMN_WIDTH,
  }));
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRows(rows);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/actions/export-statement-of-bills-xlsx.test.ts`
Expected: PASS (1 test)

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/export-statement-of-bills-xlsx.ts src/lib/actions/export-statement-of-bills-xlsx.test.ts
git commit -m "feat: add Statement of Bills XLSX export action"
```

---

### Task 5: Print view component

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-print-view.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-print-view.test.tsx`

**Interfaces:**
- Consumes: `StatementOfBillColumnKey` from `@/lib/constants/statement-of-bills-columns`; `StatementOfBillExportRow` from `@/lib/statement-of-bills/build-export-rows` (Task 1, Group A).
- Produces: `StatementOfBillsPrintView({ rows, columns }: { rows: StatementOfBillExportRow[]; columns: { key: StatementOfBillColumnKey; label: string }[] })`. Task 7 (section wiring) renders this once, fed the section's own filtered rows and visible columns.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/statement-of-bills/statement-of-bills-print-view.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatementOfBillsPrintView } from "./statement-of-bills-print-view";

describe("StatementOfBillsPrintView", () => {
  it("renders one header cell per column and one row per data row", () => {
    render(
      <StatementOfBillsPrintView
        rows={[{ bill_no: "IOCL-100" }, { bill_no: "IOCL-101" }]}
        columns={[{ key: "bill_no", label: "Bill No" }]}
      />,
    );

    expect(screen.getByText("Bill No")).toBeInTheDocument();
    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("IOCL-101")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-print-view.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-print-view'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/components/statement-of-bills/statement-of-bills-print-view.tsx
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "@/lib/statement-of-bills/build-export-rows";

type StatementOfBillsPrintViewProps = {
  rows: StatementOfBillExportRow[];
  columns: { key: StatementOfBillColumnKey; label: string }[];
};

export function StatementOfBillsPrintView({ rows, columns }: StatementOfBillsPrintViewProps) {
  return (
    <table className="hidden print:table print:w-full">
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column.key} className="border px-2 py-1 text-left text-xs">
              {column.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {columns.map((column) => (
              <td key={column.key} className="border px-2 py-1 text-xs">
                {row[column.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-print-view.test.tsx`
Expected: PASS (1 test)

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-print-view.tsx src/components/statement-of-bills/statement-of-bills-print-view.test.tsx
git commit -m "feat: add Statement of Bills print view"
```

---

### Task 6: Export dialog component

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-export-dialog.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-export-dialog.test.tsx`
- Modify: `src/lib/constants/statement-of-bills.ts` (add dialog copy constants)

**Interfaces:**
- Consumes: `STATEMENT_OF_BILLS_COLUMNS`, `StatementOfBillColumnKey` from `@/lib/constants/statement-of-bills-columns`; `buildStatementOfBillExportRows` from `@/lib/statement-of-bills/build-export-rows` (Task 1); `statementOfBillsToCsv` from `@/lib/statement-of-bills/statement-of-bill-csv` (Task 2); `statementOfBillsToJson` from `@/lib/statement-of-bills/statement-of-bill-json` (Task 3); `exportStatementOfBillsXlsx` from `@/lib/actions/export-statement-of-bills-xlsx` (Task 4); `downloadBlob` from `@/lib/utils`; `StatementOfBillRow` from `@/lib/supabase/queries/statement-of-bills`; `StatementOfBillFilterCriteria` from `@/lib/statement-of-bills/filter-statement-of-bills`.
- Produces: `StatementOfBillsExportDialog({ open, onOpenChange, rows, visibleColumnKeys, filterCriteria, onPrint }: StatementOfBillsExportDialogProps)`. Unlike Entries' dialog, this one does **not** own filter/column state itself — SoB's own toolbar and filters already own that (per this plan's Architecture note) — so it receives the already-filtered `rows` and `visibleColumnKeys` as props and has no internal column-picker or filter UI, only the five format buttons. `onPrint` is called on Print click so the parent can close the dialog and trigger `window.print()`. Task 7 (section wiring) renders this and passes `filteredRows`, `visibleColumnKeys` it already computes.

This is a deliberately smaller dialog than Entries' `ExportColumnsDialog` — no `PanelSectionCard` "Columns" panel and no "Filters" panel, since SoB's toolbar (`statement-of-bills-toolbar.tsx`) and columns popover (`statement-of-bills-columns-popover.tsx`) already do that job for the whole section, not just export. Duplicating filter/column UI inside the export dialog would violate DRY against the toolbar that already exists.

- [ ] **Step 1: Add dialog copy constants**

Add to `src/lib/constants/statement-of-bills.ts`:

```typescript
export const EXPORT_STATEMENT_OF_BILLS_DIALOG_TITLE = "Export Statement of Bills";
export const EXPORT_STATEMENT_OF_BILLS_DIALOG_DESCRIPTION =
  "Exports act on the rows and columns currently shown in the table.";
export const EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL = "Export";
export const EXPORT_STATEMENT_OF_BILLS_CANCEL_LABEL = "Cancel";
export const EXPORT_STATEMENT_OF_BILLS_ERROR_NO_COLUMNS = "No columns are visible to export. Enable at least one column.";
export const EXPORT_STATEMENT_OF_BILLS_ERROR_XLSX_FAILED = "Could not generate the Excel file. Please try again.";
export const EXPORT_STATEMENT_OF_BILLS_ERROR_COPY_FAILED = "Copy failed - downloaded as CSV instead";
export const EXPORT_STATEMENT_OF_BILLS_SUCCESS_XLSX = "Excel file downloaded";
export const EXPORT_STATEMENT_OF_BILLS_SUCCESS_CSV = "CSV file downloaded";
export const EXPORT_STATEMENT_OF_BILLS_SUCCESS_JSON = "JSON file downloaded";
export const EXPORT_STATEMENT_OF_BILLS_SUCCESS_COPY = "Copied for Excel/Sheets";
export const EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME = "statement-of-bills";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/components/statement-of-bills/statement-of-bills-export-dialog.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsExportDialog } from "./statement-of-bills-export-dialog";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function buildRow(overrides: Partial<StatementOfBillRow> = {}): StatementOfBillRow {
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

describe("StatementOfBillsExportDialog", () => {
  it("renders all five export format options when open", () => {
    render(
      <StatementOfBillsExportDialog
        open
        onOpenChange={() => {}}
        rows={[buildRow()]}
        visibleColumnKeys={["bill_no", "bill_value"]}
        filterCriteria={{ search: "", columnFilters: [] }}
        onPrint={() => {}}
      />,
    );

    expect(screen.getByText(/download \.xlsx/i)).toBeInTheDocument();
    expect(screen.getByText(/copy for sheets/i)).toBeInTheDocument();
    expect(screen.getByText(/download \.csv/i)).toBeInTheDocument();
    expect(screen.getByText(/download \.json/i)).toBeInTheDocument();
    expect(screen.getByText(/^print$/i)).toBeInTheDocument();
  });

  it("calls onPrint and closes the dialog when Print is clicked", async () => {
    const user = userEvent.setup();
    const onPrint = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <StatementOfBillsExportDialog
        open
        onOpenChange={onOpenChange}
        rows={[buildRow()]}
        visibleColumnKeys={["bill_no"]}
        filterCriteria={{ search: "", columnFilters: [] }}
        onPrint={onPrint}
      />,
    );

    await user.click(screen.getByText(/^print$/i));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onPrint).toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-export-dialog.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bills-export-dialog'"

- [ ] **Step 4: Write minimal implementation**

```typescript
// src/components/statement-of-bills/statement-of-bills-export-dialog.tsx
"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ClipboardCopy, FileJson, FileSpreadsheet, FileText, Printer } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { buildStatementOfBillExportRows } from "@/lib/statement-of-bills/build-export-rows";
import { statementOfBillsToCsv } from "@/lib/statement-of-bills/statement-of-bill-csv";
import { statementOfBillsToJson } from "@/lib/statement-of-bills/statement-of-bill-json";
import { exportStatementOfBillsXlsx } from "@/lib/actions/export-statement-of-bills-xlsx";
import type { StatementOfBillFilterCriteria } from "@/lib/statement-of-bills/filter-statement-of-bills";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import {
  EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL,
  EXPORT_STATEMENT_OF_BILLS_CANCEL_LABEL,
  EXPORT_STATEMENT_OF_BILLS_DIALOG_DESCRIPTION,
  EXPORT_STATEMENT_OF_BILLS_DIALOG_TITLE,
  EXPORT_STATEMENT_OF_BILLS_ERROR_COPY_FAILED,
  EXPORT_STATEMENT_OF_BILLS_ERROR_NO_COLUMNS,
  EXPORT_STATEMENT_OF_BILLS_ERROR_XLSX_FAILED,
  EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_COPY,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_CSV,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_JSON,
  EXPORT_STATEMENT_OF_BILLS_SUCCESS_XLSX,
} from "@/lib/constants/statement-of-bills";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";
import { downloadBlob } from "@/lib/utils";

type StatementOfBillsExportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rows: StatementOfBillRow[];
  visibleColumnKeys: StatementOfBillColumnKey[];
  filterCriteria: StatementOfBillFilterCriteria;
  onPrint: () => void;
};

type ExportFormatOption = {
  key: string;
  icon: typeof FileSpreadsheet;
  title: string;
  subtitle: string;
  onSelect: () => void | Promise<void>;
  disabled?: boolean;
  recommended?: boolean;
};

export function StatementOfBillsExportDialog({
  open,
  onOpenChange,
  rows,
  visibleColumnKeys,
  filterCriteria,
  onPrint,
}: StatementOfBillsExportDialogProps) {
  const [exporting, setExporting] = useState(false);

  const exportRows = useMemo(
    () => buildStatementOfBillExportRows(rows, visibleColumnKeys, filterCriteria),
    [rows, visibleColumnKeys, filterCriteria],
  );

  function requireColumns(): boolean {
    if (visibleColumnKeys.length === 0) {
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_NO_COLUMNS);
      return false;
    }
    return true;
  }

  function handlePrint() {
    onOpenChange(false);
    onPrint();
  }

  function handleDownloadCsv() {
    if (!requireColumns()) return;
    const csv = statementOfBillsToCsv(exportRows, visibleColumnKeys);
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.csv`);
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_CSV);
  }

  function handleDownloadJson() {
    if (!requireColumns()) return;
    const json = statementOfBillsToJson(exportRows);
    downloadBlob(new Blob([json], { type: "application/json" }), `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.json`);
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_JSON);
  }

  async function handleDownloadXlsx() {
    if (!requireColumns()) return;
    setExporting(true);
    const result = await exportStatementOfBillsXlsx(exportRows, visibleColumnKeys);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_STATEMENT_OF_BILLS_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_XLSX);
  }

  async function handleCopy() {
    if (!requireColumns()) return;
    const tsv = exportRows
      .map((row) => visibleColumnKeys.map((key) => row[key] ?? "").join("\t"))
      .join("\n");

    try {
      await navigator.clipboard.writeText(tsv);
      toast.success(EXPORT_STATEMENT_OF_BILLS_SUCCESS_COPY);
    } catch {
      handleDownloadCsv();
      toast.error(EXPORT_STATEMENT_OF_BILLS_ERROR_COPY_FAILED);
    }
  }

  const formatOptions: ExportFormatOption[] = [
    {
      key: "xlsx",
      icon: FileSpreadsheet,
      title: "Download .xlsx",
      subtitle: "Excel workbook",
      onSelect: handleDownloadXlsx,
      disabled: exporting,
      recommended: true,
    },
    { key: "copy", icon: ClipboardCopy, title: "Copy for Sheets", subtitle: "Tab-separated clipboard", onSelect: handleCopy },
    { key: "csv", icon: FileText, title: "Download .csv", subtitle: "Plain comma-separated", onSelect: handleDownloadCsv },
    { key: "json", icon: FileJson, title: "Download .json", subtitle: "Filtered, visible-column records", onSelect: handleDownloadJson },
    { key: "print", icon: Printer, title: "Print", subtitle: "Browser print dialog", onSelect: handlePrint },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>{EXPORT_STATEMENT_OF_BILLS_DIALOG_TITLE}</DialogTitle>
          <DialogDescription>{EXPORT_STATEMENT_OF_BILLS_DIALOG_DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <PanelSectionCard icon={FileSpreadsheet} title="Export as">
          <div className="flex flex-col gap-1 p-2.5">
            {formatOptions.map(({ key, icon: Icon, title, subtitle, onSelect, disabled, recommended }) => (
              <button
                key={key}
                type="button"
                onClick={() => void onSelect()}
                disabled={disabled}
                className={
                  recommended
                    ? "flex items-center gap-2.5 rounded-lg border border-primary/45 bg-primary/[0.08] px-3 py-1.5 text-left transition-colors hover:bg-primary/[0.14] disabled:pointer-events-none disabled:opacity-50"
                    : "flex items-center gap-2.5 rounded-lg border border-border px-3 py-1.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.06]"
                }
              >
                <span
                  className={
                    recommended
                      ? "flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/25 text-primary"
                      : "flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-foreground"
                  }
                >
                  <Icon className="size-3.5" strokeWidth={2.25} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] font-semibold">{title}</span>
                  <span className="block text-[11px] text-muted-foreground">{subtitle}</span>
                </span>
              </button>
            ))}
          </div>
        </PanelSectionCard>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {EXPORT_STATEMENT_OF_BILLS_CANCEL_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-export-dialog.test.tsx`
Expected: PASS (2 tests)

- [ ] **Step 6: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-export-dialog.tsx src/components/statement-of-bills/statement-of-bills-export-dialog.test.tsx src/lib/constants/statement-of-bills.ts
git commit -m "feat: add Statement of Bills export dialog"
```

---

### Task 7: Wire Export button, dialog, and print view into the section

**Files:**
- Modify: `src/components/statement-of-bills/statement-of-bills-section.tsx`
- Modify: `src/components/statement-of-bills/statement-of-bills-section.test.tsx`

**Interfaces:**
- Consumes: `StatementOfBillsExportDialog` (Task 6), `StatementOfBillsPrintView` (Task 5), `buildStatementOfBillExportRows` (Task 1), `EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL` (Task 6) — the section already computes `filteredRows` and owns `visibleColumnKeys`, both reused here without new derivation.
- Produces: no new exports — this task only adds the Export trigger button, dialog, and print view to the existing `StatementOfBillsSection` component's render output. The button is visible to every role (unlike Add Row, which is Admin/User-gated) since exporting/printing is read-only, matching Entries' Export button which has no role gate.

- [ ] **Step 1: Write the failing test**

Add to `src/components/statement-of-bills/statement-of-bills-section.test.tsx`:

```typescript
it("opens the export dialog when Export is clicked", async () => {
  const user = userEvent.setup();
  render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={null} />);

  await user.click(screen.getByRole("button", { name: /export/i }));

  expect(screen.getByText(/export statement of bills/i)).toBeInTheDocument();
});

it("shows the Export button even when the current user has no role", () => {
  render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={null} />);
  expect(screen.getByRole("button", { name: /export/i })).toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: FAIL — no button with accessible name matching /export/i

- [ ] **Step 3: Wire the button, dialog, and print view into the section**

Modify `src/components/statement-of-bills/statement-of-bills-section.tsx`:

```typescript
"use client";

import { useMemo, useState } from "react";
import { StatementOfBillsToolbar, STATEMENT_OF_BILLS_STATUS_FILTER_ALL, type StatementOfBillsStatusFilterValue } from "./statement-of-bills-toolbar";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { StatementOfBillsAddRowDialog } from "./statement-of-bills-add-row-dialog";
import { StatementOfBillsExportDialog } from "./statement-of-bills-export-dialog";
import { StatementOfBillsPrintView } from "./statement-of-bills-print-view";
import { Button } from "@/components/ui/button";
import { filterStatementOfBills, type StatementOfBillFilterCriteria } from "@/lib/statement-of-bills/filter-statement-of-bills";
import { buildStatementOfBillExportRows } from "@/lib/statement-of-bills/build-export-rows";
import { DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS, STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL, EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL } from "@/lib/constants/statement-of-bills";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export const STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY = "statement-of-bills-visible-columns";

type StatementOfBillsSectionProps = {
  rows: StatementOfBillRow[];
  currentUserRole: UserRole | null;
  onRowAdded?: () => void;
};

export function StatementOfBillsSection({ rows, currentUserRole, onRowAdded }: StatementOfBillsSectionProps) {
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
  const [addRowDialogOpen, setAddRowDialogOpen] = useState(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  const canAddRow = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;

  const knownTankerNos = useMemo(
    () => Array.from(new Set(rows.map((row) => row.tanker_no).filter((value): value is string => Boolean(value)))),
    [rows],
  );

  const filterCriteria: StatementOfBillFilterCriteria = useMemo(
    () => ({
      search,
      columnFilters:
        paymentStatusFilter === STATEMENT_OF_BILLS_STATUS_FILTER_ALL
          ? []
          : [{ columnKey: "payment_status", type: "enum", value: paymentStatusFilter }],
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      tankerNo: tankerNoFilter || undefined,
    }),
    [search, paymentStatusFilter, dateFrom, dateTo, tankerNoFilter],
  );

  const filteredRows = useMemo(
    () => filterStatementOfBills(rows, filterCriteria),
    [rows, filterCriteria],
  );

  const printRows = useMemo(
    () => buildStatementOfBillExportRows(rows, visibleColumnKeys, filterCriteria),
    [rows, visibleColumnKeys, filterCriteria],
  );

  const printColumns = useMemo(
    () => STATEMENT_OF_BILLS_COLUMNS.filter((column) => visibleColumnKeys.includes(column.key)),
    [visibleColumnKeys],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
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
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => setExportDialogOpen(true)}>
            {EXPORT_STATEMENT_OF_BILLS_BUTTON_LABEL}
          </Button>
          {canAddRow && (
            <Button onClick={() => setAddRowDialogOpen(true)}>{ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL}</Button>
          )}
        </div>
      </div>

      <StatementOfBillsTable rows={filteredRows} visibleColumnKeys={visibleColumnKeys} />

      <StatementOfBillsAddRowDialog
        open={addRowDialogOpen}
        onOpenChange={setAddRowDialogOpen}
        onRowAdded={() => onRowAdded?.()}
      />

      <StatementOfBillsExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        rows={rows}
        visibleColumnKeys={visibleColumnKeys}
        filterCriteria={filterCriteria}
        onPrint={() => window.print()}
      />

      <StatementOfBillsPrintView rows={printRows} columns={printColumns} />
    </div>
  );
}
```

Note: the export dialog receives `rows` (unfiltered) plus `filterCriteria`, and narrows internally via `buildStatementOfBillExportRows` — same division of responsibility as the on-screen table's `filteredRows`, just computed a second time inside the dialog from the same inputs. This avoids passing already-built `StatementOfBillExportRow[]` in twice (once for print, once for the dialog) while keeping both derivations pure functions of `rows` + `filterCriteria` + `visibleColumnKeys`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: PASS (all tests, old and new)

- [ ] **Step 5: Run the full suite and type/lint check**

Run: `npm test`
Expected: all tests pass, no regressions in `entries-page-client` or other consumers of `StatementOfBillsSection`.

Run: `npx tsc --noEmit`
Expected: no type errors.

Run: `npm run lint` (or the project's configured lint script)
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-section.tsx src/components/statement-of-bills/statement-of-bills-section.test.tsx
git commit -m "feat: wire Export/Print into Statement of Bills section"
```

---

## Self-review notes

- **Spec coverage:** Task 1 covers filtering+row-narrowing (design doc line 37); Task 2 covers CSV (line 38); Task 3 covers JSON (line 39, diverging from Entries per scope decision 4); Task 4 covers XLSX server action (line 40); Task 5 covers the print view (line 41); Task 6-7 cover the export dialog trigger and section wiring (lines 36, 44). The design doc's own suggested checkpoint split (line 46) is reflected as Group A / Group B.
- **Architecture deviation flagged:** the design doc's file list doesn't explicitly say where the dialog/print view are *rendered* — this plan resolves that ambiguity by keeping all SoB state ownership inside `StatementOfBillsSection` (consistent with 2A and 2B-i precedent), rather than lifting state to `entries-page-client.tsx` the way Entries does it. This is called out explicitly in the Architecture section above so it doesn't get missed at review time.
- **No shared component extraction** between Entries' and SoB's export dialogs/print views, matching design doc line 48 and the Documents precedent.
