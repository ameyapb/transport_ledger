# Runsheet Bill: Print/invoice view + Excel export (Phase 5, sub-plan 3B-iv) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let any user view a saved Runsheet Bill as a formatted printable invoice and export it as a raw/unstyled `.xlsx` workbook, per spec §5.2 Print/View.

**Architecture:** A pure-presentational `RunsheetBillPrintView` component renders the invoice layout from a `RunsheetBillRecord` (the type `getRunsheetBillById` already returns). A new server component route `/generate-bill/runsheet-bill/[id]/print` fetches the record and renders that view plus a client-side toolbar (Print button calling `window.print()`, Export Excel button calling a new server action). `exportRunsheetBillXlsx` mirrors the existing `exportStatementOfBillsXlsx` shape exactly (ExcelJS, base64 round-trip, `downloadBlob` on the client). `RunsheetBillListTable` gains a View/Print link per row using the constant that already exists but is unused (`RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL`).

**Tech Stack:** Next.js App Router (server components + `notFound()`), ExcelJS (already a dependency, used by `export-statement-of-bills-xlsx.ts`), Vitest + Testing Library, existing `amountInWords`, `formatDisplayDate`, `formatCurrency`, `formatRunsheetBillPeriod`, `downloadBlob` helpers.

## Global Constraints

- No new dependencies — reuse ExcelJS exactly as `export-statement-of-bills-xlsx.ts` already does.
- Excel export is explicitly "raw, no borders" per spec §5.2 — do not attempt cell-style/border replication.
- All money values render via the existing `formatCurrency`/`amountInWords` helpers — never format currency inline or with plain floats.
- GSTIN field placement on the print view must match the spec's already-correct (if confusingly labeled) mapping: `gstin_na` ("GSTIN Number (buyer)" on the form) renders under the **supplier** block; `gstin_number` renders under the **IOCL/recipient** block. Do not "fix" this — it is not a bug, just a confusing label already documented in spec §5.2.
- No em dashes, no emojis, in code/commits/docs.
- Business logic (amount-in-words, currency/date formatting) stays out of the presentational component — call the existing helpers, don't reimplement.

---

### Task 1: `RunsheetBillPrintView` component

**Files:**
- Create: `src/components/generate-bill/runsheet-bill-print-view.tsx`
- Test: `src/components/generate-bill/runsheet-bill-print-view.test.tsx`

**Interfaces:**
- Consumes: `RunsheetBillRecord`, `RunsheetBillLineItemRow` (`@/lib/supabase/queries/runsheet-bill-by-id`), `amountInWords` (`@/lib/amount-in-words`), `formatCurrency` (`@/lib/format-currency`), `formatDisplayDate` (`@/lib/format-date`), `formatRunsheetBillPeriod` (`@/lib/runsheet-bill/format-runsheet-bill-period`).
- Produces: `RunsheetBillPrintView({ record: RunsheetBillRecord })` — a pure presentational component. Task 3 (the print route) renders this directly.

- [ ] **Step 1: Write the failing test file**

Create `src/components/generate-bill/runsheet-bill-print-view.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RunsheetBillPrintView } from "./runsheet-bill-print-view";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: "B-1",
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "123 SUPPLIER ROAD",
  site_label: "Koyali Terminal",
  site_address: "KOYALI, GUJARAT",
  gstin_na: "NOT APPLICABLE",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "9965",
  line_items: [
    { id: "1", srNo: 1, description: "KOYALI TERMINAL TRANSPORT  BILL for the period of  01.08.2026 TO 31.08.2026", amount: 5000 },
    { id: "2", srNo: 2, description: "EXTRA CHARGE", amount: 1200 },
  ],
};

describe("RunsheetBillPrintView", () => {
  it("renders the bill/date block, supplier and IOCL blocks with correct GSTIN placement", () => {
    render(<RunsheetBillPrintView record={RECORD} />);

    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("01.08.2026")).toBeInTheDocument();
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("123 SUPPLIER ROAD")).toBeInTheDocument();

    const supplierGstin = screen.getByTestId("print-view-supplier-gstin");
    expect(supplierGstin).toHaveTextContent("NOT APPLICABLE");

    const iociGstin = screen.getByTestId("print-view-iocl-gstin");
    expect(iociGstin).toHaveTextContent("27AAACI1681G1ZP");
  });

  it("renders one row per line item with Sr.No, description, and formatted amount", () => {
    render(<RunsheetBillPrintView record={RECORD} />);

    expect(screen.getByText("EXTRA CHARGE")).toBeInTheDocument();
    expect(screen.getByText("₹5,000.00")).toBeInTheDocument();
    expect(screen.getByText("₹1,200.00")).toBeInTheDocument();
  });

  it("renders the total, amount in words, and signature block", () => {
    render(<RunsheetBillPrintView record={RECORD} />);

    expect(screen.getByText("₹6,200.00")).toBeInTheDocument();
    expect(screen.getByText("SIX THOUSAND TWO HUNDRED RUPEES ONLY")).toBeInTheDocument();
    expect(screen.getByText(/For SHREE DATTA CARRIERS/i)).toBeInTheDocument();
    expect(screen.getByText(/Authorized Signatory/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-view.test.tsx`
Expected: FAIL with a module-not-found error for `./runsheet-bill-print-view`.

- [ ] **Step 3: Write the implementation**

Create `src/components/generate-bill/runsheet-bill-print-view.tsx`:

```tsx
import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RUNSHEET_BILL_PRINT_VIEW_HEADING = "INVOICE";
const RUNSHEET_BILL_PRINT_VIEW_SUPPLIER_HEADING = "Supplier";
const RUNSHEET_BILL_PRINT_VIEW_RECIPIENT_HEADING = "IOCL (Recipient)";
const RUNSHEET_BILL_PRINT_VIEW_TOTAL_LABEL = "Total Amount";
const RUNSHEET_BILL_PRINT_VIEW_SIGNATORY_LABEL = "Authorized Signatory";

function computeTotalAmount(record: RunsheetBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.amount, 0);
}

type RunsheetBillPrintViewProps = { record: RunsheetBillRecord };

export function RunsheetBillPrintView({ record }: RunsheetBillPrintViewProps) {
  const totalAmount = computeTotalAmount(record);

  return (
    <div className="hidden print:flex print:w-full print:flex-col print:gap-4 print:p-6 print:text-sm">
      <h1 className="text-right text-lg font-semibold">{RUNSHEET_BILL_PRINT_VIEW_HEADING}</h1>

      <div className="flex justify-end gap-8 text-xs">
        <div>
          <div>IOCL Bill No.: {record.iocl_bill_number}</div>
          <div>Bill No.: {record.bill_no}</div>
        </div>
        <div>Date: {formatDisplayDate(record.bill_date)}</div>
      </div>

      <div className="grid grid-cols-2 gap-6 text-xs">
        <div>
          <div className="font-semibold">{RUNSHEET_BILL_PRINT_VIEW_SUPPLIER_HEADING}</div>
          <div>{record.supplier_name}</div>
          <div className="whitespace-pre-line">{record.supplier_address}</div>
          <div data-testid="print-view-supplier-gstin">GSTIN: {record.gstin_na}</div>
        </div>
        <div>
          <div className="font-semibold">{RUNSHEET_BILL_PRINT_VIEW_RECIPIENT_HEADING}</div>
          <div>{record.site_label}</div>
          <div className="whitespace-pre-line">{record.site_address}</div>
          <div data-testid="print-view-iocl-gstin">GSTIN: {record.gstin_number}</div>
          <div>Place of Supply: {record.place_of_supply}</div>
          <div>HSN/SAC: {record.hsn_sac}</div>
          <div>Period: {formatRunsheetBillPeriod(record.period_from, record.period_to)}</div>
          <div>Reverse Charge Applicable: {record.reverse_charge}</div>
        </div>
      </div>

      <table className="w-full text-xs">
        <thead>
          <tr>
            <th className="border px-2 py-1 text-left">Sr.No</th>
            <th className="border px-2 py-1 text-left">Description</th>
            <th className="border px-2 py-1 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {record.line_items.map((item) => (
            <tr key={item.id}>
              <td className="border px-2 py-1">{item.srNo}</td>
              <td className="border px-2 py-1">{item.description}</td>
              <td className="border px-2 py-1 text-right">{formatCurrency(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col items-end gap-1 text-xs">
        <div>Amount in words: {amountInWords(totalAmount)}</div>
        <div className="font-semibold">
          {RUNSHEET_BILL_PRINT_VIEW_TOTAL_LABEL}: {formatCurrency(totalAmount)}
        </div>
      </div>

      <div className="mt-8 flex flex-col items-end gap-8 text-xs">
        <div className="flex flex-col items-center gap-1">
          <div>For {record.supplier_name}</div>
          <div>{RUNSHEET_BILL_PRINT_VIEW_SIGNATORY_LABEL}</div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-view.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-print-view.tsx src/components/generate-bill/runsheet-bill-print-view.test.tsx
git commit -m "feat: add RunsheetBillPrintView component"
```

---

### Task 2: `exportRunsheetBillXlsx` server action

**Files:**
- Create: `src/lib/actions/export-runsheet-bill-xlsx.ts`
- Test: `src/lib/actions/export-runsheet-bill-xlsx.test.ts`
- Modify: `src/lib/constants/runsheet-bill-list.ts` (add export-related constants)

**Interfaces:**
- Consumes: `RunsheetBillRecord` (`@/lib/supabase/queries/runsheet-bill-by-id`), `amountInWords` (`@/lib/amount-in-words`), `formatDisplayDate` (`@/lib/format-date`), `formatRunsheetBillPeriod` (`@/lib/runsheet-bill/format-runsheet-bill-period`).
- Produces: `exportRunsheetBillXlsx(record: RunsheetBillRecord): Promise<{ success: true; base64: string } | { success: false; error: string }>`. Task 3 (the print route toolbar) calls this exactly like `StatementOfBillsExportDialog.handleDownloadXlsx` calls `exportStatementOfBillsXlsx`.

- [ ] **Step 1: Add export-related constants to `runsheet-bill-list.ts`**

Append to `src/lib/constants/runsheet-bill-list.ts`:

```ts
export const EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED = "Could not generate the Excel file. Please try again.";
export const EXPORT_RUNSHEET_BILL_SUCCESS_XLSX = "Excel file downloaded";
export const EXPORT_RUNSHEET_BILL_FILE_BASENAME = "runsheet-bill";
```

- [ ] **Step 2: Write the failing test file**

Create `src/lib/actions/export-runsheet-bill-xlsx.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportRunsheetBillXlsx } from "./export-runsheet-bill-xlsx";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: "B-1",
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "123 SUPPLIER ROAD",
  site_label: "Koyali Terminal",
  site_address: "KOYALI, GUJARAT",
  gstin_na: "NOT APPLICABLE",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "9965",
  line_items: [{ id: "1", srNo: 1, description: "TRANSPORT CHARGE", amount: 5000 }],
};

describe("exportRunsheetBillXlsx", () => {
  it("writes metadata rows, a line-items table, and a total row to the worksheet", async () => {
    const result = await exportRunsheetBillXlsx(RECORD);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const workbook = new ExcelJS.Workbook();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = Buffer.from(result.base64, "base64") as any;
    await workbook.xlsx.load(buffer);
    const worksheet = workbook.worksheets[0];

    const rowsText: string[] = [];
    worksheet.eachRow((row) => {
      rowsText.push(row.values ? row.values.toString() : "");
    });
    const fullText = rowsText.join("\n");

    expect(fullText).toContain("IOCL-100");
    expect(fullText).toContain("SHREE DATTA CARRIERS");
    expect(fullText).toContain("Sr.No");
    expect(fullText).toContain("TRANSPORT CHARGE");
    expect(fullText).toContain("5000");
    expect(fullText).toContain("Total");
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run src/lib/actions/export-runsheet-bill-xlsx.test.ts`
Expected: FAIL with a module-not-found error for `./export-runsheet-bill-xlsx`.

- [ ] **Step 4: Write the implementation**

Create `src/lib/actions/export-runsheet-bill-xlsx.ts`:

```ts
"use server";

import ExcelJS from "exceljs";
import { amountInWords } from "@/lib/amount-in-words";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const EXPORT_WORKSHEET_NAME = "Runsheet Bill";
const EXPORT_COLUMN_WIDTH = 28;
const EXPORT_LINE_ITEM_HEADER = ["Sr.No", "Description", "Amount"];

function computeTotalAmount(record: RunsheetBillRecord): number {
  return record.line_items.reduce((sum, item) => sum + item.amount, 0);
}

function metadataRows(record: RunsheetBillRecord): [string, string][] {
  return [
    ["IOCL Bill No.", record.iocl_bill_number ?? ""],
    ["Bill No.", record.bill_no ?? ""],
    ["Date", formatDisplayDate(record.bill_date)],
    ["Vendor Code", record.vendor_code ?? ""],
    ["Supplier Name", record.supplier_name ?? ""],
    ["Supplier Address", record.supplier_address ?? ""],
    ["Site", record.site_label ?? ""],
    ["Site Address", record.site_address ?? ""],
    ["GSTIN Number (buyer)", record.gstin_na ?? ""],
    ["GSTIN Number", record.gstin_number ?? ""],
    ["Reverse Charge Applicable", record.reverse_charge],
    ["Place of Supply", record.place_of_supply ?? ""],
    ["Period", formatRunsheetBillPeriod(record.period_from, record.period_to)],
    ["HSN/SAC", record.hsn_sac ?? ""],
  ];
}

export type ExportRunsheetBillXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportRunsheetBillXlsx(record: RunsheetBillRecord): Promise<ExportRunsheetBillXlsxResult> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);
  worksheet.columns = [{ width: EXPORT_COLUMN_WIDTH }, { width: EXPORT_COLUMN_WIDTH }, { width: EXPORT_COLUMN_WIDTH }];

  metadataRows(record).forEach(([label, value]) => worksheet.addRow([label, value]));
  worksheet.addRow([]);

  worksheet.addRow(EXPORT_LINE_ITEM_HEADER).font = { bold: true };
  record.line_items.forEach((item) => worksheet.addRow([item.srNo, item.description, item.amount]));

  const totalAmount = computeTotalAmount(record);
  worksheet.addRow(["", "Total", totalAmount]);
  worksheet.addRow(["", "Amount in Words", amountInWords(totalAmount)]);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/lib/actions/export-runsheet-bill-xlsx.test.ts`
Expected: PASS (1 test).

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/export-runsheet-bill-xlsx.ts src/lib/actions/export-runsheet-bill-xlsx.test.ts src/lib/constants/runsheet-bill-list.ts
git commit -m "feat: add exportRunsheetBillXlsx action"
```

---

### Task 3: Print route + toolbar, wired from the list

**Files:**
- Create: `src/app/(shell)/generate-bill/runsheet-bill/[id]/print/page.tsx`
- Create: `src/components/generate-bill/runsheet-bill-print-toolbar.tsx`
- Test: `src/components/generate-bill/runsheet-bill-print-toolbar.test.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`

**Interfaces:**
- Consumes: `getRunsheetBillById` (`@/lib/supabase/queries/runsheet-bill-by-id`), `RunsheetBillPrintView` (Task 1), `exportRunsheetBillXlsx` (Task 2), `downloadBlob` (`@/lib/utils`), `RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL` (already defined in `@/lib/constants/runsheet-bill-list`), `EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED`/`EXPORT_RUNSHEET_BILL_SUCCESS_XLSX`/`EXPORT_RUNSHEET_BILL_FILE_BASENAME` (Task 2).
- Produces: route `/generate-bill/runsheet-bill/[id]/print`; `RunsheetBillPrintToolbar({ record: RunsheetBillRecord })` client component. Nothing else depends on these — this is the final task.

- [ ] **Step 1: Write the failing test for the toolbar**

Create `src/components/generate-bill/runsheet-bill-print-toolbar.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RunsheetBillPrintToolbar } from "./runsheet-bill-print-toolbar";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: null,
  bill_no: null,
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: null,
  site_label: null,
  site_address: null,
  gstin_na: null,
  gstin_number: null,
  reverse_charge: "YES",
  place_of_supply: null,
  period_from: null,
  period_to: null,
  hsn_sac: null,
  line_items: [],
};

const mockExportRunsheetBillXlsx = vi.fn();
vi.mock("@/lib/actions/export-runsheet-bill-xlsx", () => ({
  exportRunsheetBillXlsx: (...args: unknown[]) => mockExportRunsheetBillXlsx(...args),
}));

const mockDownloadBlob = vi.fn();
vi.mock("@/lib/utils", () => ({ downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args) }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillPrintToolbar", () => {
  beforeEach(() => {
    mockExportRunsheetBillXlsx.mockReset();
    mockDownloadBlob.mockReset();
    window.print = vi.fn();
  });

  it("calls window.print when the Print button is clicked", async () => {
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /print/i }));

    expect(window.print).toHaveBeenCalled();
  });

  it("downloads the xlsx file when Export Excel succeeds", async () => {
    const { toast } = await import("sonner");
    mockExportRunsheetBillXlsx.mockResolvedValue({ success: true, base64: btoa("data") });
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(mockExportRunsheetBillXlsx).toHaveBeenCalledWith(RECORD);
    expect(mockDownloadBlob).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Excel file downloaded");
  });

  it("shows an error toast when Export Excel fails", async () => {
    const { toast } = await import("sonner");
    mockExportRunsheetBillXlsx.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(toast.error).toHaveBeenCalledWith("Could not generate the Excel file. Please try again.");
    expect(mockDownloadBlob).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-toolbar.test.tsx`
Expected: FAIL with a module-not-found error for `./runsheet-bill-print-toolbar`.

- [ ] **Step 3: Write the toolbar implementation**

Create `src/components/generate-bill/runsheet-bill-print-toolbar.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Printer, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportRunsheetBillXlsx } from "@/lib/actions/export-runsheet-bill-xlsx";
import { downloadBlob } from "@/lib/utils";
import {
  EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED,
  EXPORT_RUNSHEET_BILL_FILE_BASENAME,
  EXPORT_RUNSHEET_BILL_SUCCESS_XLSX,
} from "@/lib/constants/runsheet-bill-list";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RUNSHEET_BILL_PRINT_BUTTON_LABEL = "Print";
const RUNSHEET_BILL_EXPORT_EXCEL_BUTTON_LABEL = "Export Excel";

type RunsheetBillPrintToolbarProps = { record: RunsheetBillRecord };

export function RunsheetBillPrintToolbar({ record }: RunsheetBillPrintToolbarProps) {
  const [exporting, setExporting] = useState(false);

  function handlePrint() {
    window.print();
  }

  async function handleExportExcel() {
    setExporting(true);
    const result = await exportRunsheetBillXlsx(record);
    setExporting(false);

    if (!result.success) {
      toast.error(EXPORT_RUNSHEET_BILL_ERROR_XLSX_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${EXPORT_RUNSHEET_BILL_FILE_BASENAME}.xlsx`,
    );
    toast.success(EXPORT_RUNSHEET_BILL_SUCCESS_XLSX);
  }

  return (
    <div className="flex gap-2 print:hidden">
      <Button type="button" variant="outline" onClick={handlePrint}>
        <Printer className="size-4" />
        {RUNSHEET_BILL_PRINT_BUTTON_LABEL}
      </Button>
      <Button type="button" variant="outline" onClick={() => void handleExportExcel()} disabled={exporting}>
        <FileSpreadsheet className="size-4" />
        {RUNSHEET_BILL_EXPORT_EXCEL_BUTTON_LABEL}
      </Button>
    </div>
  );
}
```

- [ ] **Step 4: Run the toolbar test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-toolbar.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Create the print route**

Create `src/app/(shell)/generate-bill/runsheet-bill/[id]/print/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { RunsheetBillPrintView } from "@/components/generate-bill/runsheet-bill-print-view";
import { RunsheetBillPrintToolbar } from "@/components/generate-bill/runsheet-bill-print-toolbar";
import { getRunsheetBillById } from "@/lib/supabase/queries/runsheet-bill-by-id";

type PrintRunsheetBillPageProps = { params: Promise<{ id: string }> };

export default async function PrintRunsheetBillPage({ params }: PrintRunsheetBillPageProps) {
  const { id } = await params;
  const bill = await getRunsheetBillById(id);

  if (!bill) notFound();

  return (
    <div className="flex flex-col gap-4 p-8">
      <RunsheetBillPrintToolbar record={bill} />
      <RunsheetBillPrintView record={bill} />
    </div>
  );
}
```

This route has no dedicated test file, following the same convention as `[id]/edit/page.tsx` (no test file for that route either) — its behavior is fully covered by `RunsheetBillPrintView`'s and `RunsheetBillPrintToolbar`'s own tests plus `getRunsheetBillById`'s existing tests.

- [ ] **Step 6: Add a failing test for the View/Print link in the list table**

In `src/components/generate-bill/runsheet-bill-list-table.test.tsx`, add this test (inside the existing `describe` block):

```tsx
  it("renders a View/Print link to the print route", () => {
    render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);

    const printLink = screen.getByRole("link", { name: "View / Print" });
    expect(printLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/print");
  });
```

- [ ] **Step 7: Run the test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: FAIL — no such link rendered yet.

- [ ] **Step 8: Wire the View/Print link into the list table**

In `src/components/generate-bill/runsheet-bill-list-table.tsx`, add the import:

```ts
import { RUNSHEET_BILL_LIST_EDIT_LABEL, RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE, RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL } from "@/lib/constants/runsheet-bill-list";
```

(This replaces the existing import line that lists `RUNSHEET_BILL_LIST_EDIT_LABEL, RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE` — add `RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL` to it.)

Add the link before the Edit link in the Actions cell:

```tsx
                      <Link href={`/generate-bill/runsheet-bill/${row.id}/print`} className="text-sm text-primary hover:underline">
                        {RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL}
                      </Link>
                      <Link href={`/generate-bill/runsheet-bill/${row.id}/edit`} className="text-sm text-primary hover:underline">
                        {RUNSHEET_BILL_LIST_EDIT_LABEL}
                      </Link>
```

- [ ] **Step 9: Run the test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: PASS (5 tests).

- [ ] **Step 10: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass, no regressions.

- [ ] **Step 11: Run typecheck and lint**

Run: `npx tsc --noEmit` and `npm run lint`
Expected: `tsc` clean; lint has only the same 4 pre-existing `react-hooks/set-state-in-effect` errors noted in prior phases (unrelated to this change).

- [ ] **Step 12: Commit**

```bash
git add src/app/\(shell\)/generate-bill/runsheet-bill/\[id\]/print/page.tsx src/components/generate-bill/runsheet-bill-print-toolbar.tsx src/components/generate-bill/runsheet-bill-print-toolbar.test.tsx src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx
git commit -m "feat: add runsheet bill print route with print/export toolbar"
```

---

### Task 4: Manual live verification and roadmap update

**Files:**
- Modify: `docs/implementation-roadmap.md` (mark sub-phase 3B-iv complete, matching the existing entry style)

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing consumed by later tasks — this is the final task in the plan.

- [ ] **Step 1: Manually verify in the browser (or note deferral)**

Start the dev server (`npm run dev`), open `/generate-bill/runsheet-bill`, click "View / Print" on an existing bill. Verify: bill/date block, supplier vs. IOCL blocks with GSTIN fields in the documented (swapped-label) positions, line-items table, total + amount-in-words, signature block. Click Print and confirm the browser print preview shows the invoice layout only (toolbar hidden via `print:hidden`). Click Export Excel and confirm a `.xlsx` file downloads and opens with metadata rows, the line-items table, and a total row. If browser verification isn't possible in this environment, note that explicitly in the roadmap update instead of claiming it was done.

- [ ] **Step 2: Update the roadmap entry**

In `docs/implementation-roadmap.md`, replace the "Sub-phase 3B-iv" bullet (currently reading "not yet implemented") with a completed-status entry following the exact style of the 3B-iii entry immediately above it — describe what was built, the test count after this plan's tests are added, `tsc`/lint status, and the verification outcome from Step 1. Also add a closing summary line noting all of sub-plan 3B (3B-i through 3B-iv) is now complete, matching how the Documents UX redesign sub-plan was closed out in Phase 4.

- [ ] **Step 3: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: update roadmap for Phase 5 sub-plan 3B-iv completion"
```
