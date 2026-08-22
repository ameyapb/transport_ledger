# Phase 5 Sub-plan 3B — IOCL Runsheet Bill: List View, Print/Invoice View, Payment Prompt, Delete, Excel Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A saved Runsheet Bill is fully usable end-to-end per spec §5.2: discoverable from a list, editable (already built in sub-plan 3A), printable/exportable as an invoice, has a working Payment Prompt that pushes status to its linked Statement of Bills row, and Admin-only soft-delete that cascades to the linked SoB row.

**Architecture:** Follows the exact Statement of Bills read/write/UI pattern established in Phase 5 sub-plan 2B: a typed query module, thin `"use server"` actions gated by `hasRole`, a client list component composed from small pieces (table, per-row payment control, per-row delete button), a hidden `print:table` view toggled by `window.print()`, and an Excel export action using `exceljs` exactly like `export-statement-of-bills-xlsx.ts`. No new UI primitives or dependencies — every piece here is a Runsheet Bill-flavored copy of an already-proven Statement of Bills piece.

**Tech Stack:** Next.js App Router + TypeScript, Supabase (Postgres) via `createSupabaseServerClient`, shadcn/ui (Table, Select, Button, AlertDialog — all existing), `exceljs` (existing dependency), Vitest + React Testing Library.

**Depends on:** Phase 5 sub-plan 3A (data layer, `option-pool-select.tsx`, `saveRunsheetBill`/`updateRunsheetBill`, `getRunsheetBillById`, the `/generate-bill` landing page and `runsheet-bill/new` + `runsheet-bill/[id]/edit` routes). This plan assumes 3A is merged — every type and route path referenced below (`RunsheetBillRecord`, `RunsheetBillLineItemRow`, `/generate-bill/runsheet-bill/[id]/edit`) is defined there, not redefined here.

## Global Constraints

- All money arithmetic (Total Amount, amount-in-words) reuses `amountInWords` from sub-plan 3A — never recompute money as a raw float; `total_amount` is read as-is from the `numeric(12,2)` column.
- Never hardcode magic strings/numbers — payment option labels, error messages, action log labels, file basenames all live in named constants.
- Every new module/action/component gets a colocated test in the same task; run the full suite before each commit that isn't purely a test-writing step.
- Soft-delete / role-gating conventions already established (`hasRole`, `USER_ROLE_ADMIN` for delete, `USER_ROLE_ADMIN`/`USER_ROLE_USER` for payment updates) must be followed exactly — no new auth pattern.
- No PIN prompts anywhere (fully removed per CLAUDE.md).
- Delete cascades to the linked Statement of Bills row via `deleted_at` (soft-delete), never a hard delete — matches the project's soft-delete policy.
- Payment Prompt cascade is one-directional in this sub-plan (Runsheet Bill → its linked SoB row). Full bidirectional sync (SoB → bill, and Toll Bill's equivalent) is Phase 5 sub-plan 5's job — do not attempt it here.
- Business logic stays out of presentational components — the cascade/update logic lives in `src/lib/actions/`, not inlined in `.tsx` files.

---

## Sub-phase 3B-i — Read layer + list view (no write actions yet)

**Scope:** a user can navigate to a Runsheet Bill list and see every active bill in a table, with Edit linking to the existing 3A edit route. No Payment Prompt, delete, print, or export yet — those are additive in later sub-phases and don't change this table's shape.

### Task 1: `getActiveRunsheetBills` query

**Files:**
- Create: `src/lib/supabase/queries/runsheet-bills.ts`
- Test: `src/lib/supabase/queries/runsheet-bills.test.ts`

**Interfaces:**
- Consumes: `createSupabaseServerClient` from `@/lib/supabase/server` (existing).
- Produces:
  - `export const RUNSHEET_BILLS_TABLE = "runsheet_bills"`
  - `export type RunsheetBillListRow = { id: string; iocl_bill_number: string | null; bill_no: string | null; bill_date: string | null; supplier_name: string | null; site_label: string | null; period_from: string | null; period_to: string | null; total_amount: number; payment_status: string | null }`
  - `export async function getActiveRunsheetBills(): Promise<RunsheetBillListRow[]>` — reads active (`deleted_at is null`) rows, ordered by `bill_date` descending, selecting only the list-view columns above (not `line_items`/`amount_in_words`/addresses — those are edit/print-only concerns).

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/supabase/queries/runsheet-bills.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockOrder = vi.fn();
const mockIs = vi.fn(() => ({ order: mockOrder }));
const mockSelect = vi.fn(() => ({ is: mockIs }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveRunsheetBills", () => {
  beforeEach(() => {
    mockOrder.mockReset();
    mockIs.mockClear();
    mockSelect.mockClear();
    mockFrom.mockClear();
  });

  it("reads active rows ordered by bill_date descending", async () => {
    mockOrder.mockResolvedValue({
      data: [
        {
          id: "bill-1",
          iocl_bill_number: "IOCL-1",
          bill_no: null,
          bill_date: "2026-08-01",
          supplier_name: "SHREE DATTA CARRIERS",
          site_label: "Koyali Terminal",
          period_from: "2026-08-01",
          period_to: "2026-08-31",
          total_amount: 1000,
          payment_status: null,
        },
      ],
      error: null,
    });
    const { getActiveRunsheetBills } = await import("./runsheet-bills");

    const result = await getActiveRunsheetBills();

    expect(mockFrom).toHaveBeenCalledWith("runsheet_bills");
    expect(mockSelect).toHaveBeenCalledWith(
      "id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, period_from, period_to, total_amount, payment_status",
    );
    expect(mockIs).toHaveBeenCalledWith("deleted_at", null);
    expect(mockOrder).toHaveBeenCalledWith("bill_date", { ascending: false });
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("bill-1");
  });

  it("returns an empty array when the query errors", async () => {
    mockOrder.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { getActiveRunsheetBills } = await import("./runsheet-bills");

    const result = await getActiveRunsheetBills();

    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/supabase/queries/runsheet-bills.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/supabase/queries/runsheet-bills.ts
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const RUNSHEET_BILLS_TABLE = "runsheet_bills";

const RUNSHEET_BILL_LIST_COLUMNS =
  "id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, period_from, period_to, total_amount, payment_status";

export type RunsheetBillListRow = {
  id: string;
  iocl_bill_number: string | null;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  period_from: string | null;
  period_to: string | null;
  total_amount: number;
  payment_status: string | null;
};

export async function getActiveRunsheetBills(): Promise<RunsheetBillListRow[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from(RUNSHEET_BILLS_TABLE)
    .select(RUNSHEET_BILL_LIST_COLUMNS)
    .is("deleted_at", null)
    .order("bill_date", { ascending: false });

  if (error || !data) return [];

  return data as RunsheetBillListRow[];
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/supabase/queries/runsheet-bills.test.ts`
Expected: PASS (both tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/queries/runsheet-bills.ts src/lib/supabase/queries/runsheet-bills.test.ts
git commit -m "feat: add getActiveRunsheetBills list query"
```

---

### Task 2: Runsheet Bill list constants + period/status formatting helper

**Files:**
- Create: `src/lib/constants/runsheet-bill-list.ts`
- Create: `src/lib/runsheet-bill/format-runsheet-bill-period.ts`
- Test: `src/lib/runsheet-bill/format-runsheet-bill-period.test.ts`

**Interfaces:**
- Consumes: `formatDisplayDate` from `@/lib/format-date` (existing).
- Produces:
  - `export const RUNSHEET_BILL_LIST_PAGE_TITLE = "IOCL Runsheet Bills"`
  - `export const RUNSHEET_BILL_LIST_NEW_BILL_LABEL = "+ New Runsheet Bill"`
  - `export const RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE = "No Runsheet Bills yet."`
  - `export const RUNSHEET_BILL_LIST_EDIT_LABEL = "Edit"`
  - `export const RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL = "View / Print"`
  - `export const RUNSHEET_BILL_LIST_STATEMENT_OF_BILLS_SHORTCUT_LABEL = "View in Statement of Bills"`
  - `export function formatRunsheetBillPeriod(periodFrom: string | null, periodTo: string | null): string` — returns `"{DD.MM.YYYY} TO {DD.MM.YYYY}"` via `formatDisplayDate` on each side, joined by `" TO "`; returns `""` if either side is null (no dangling "TO").

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/runsheet-bill/format-runsheet-bill-period.test.ts
import { describe, expect, it } from "vitest";
import { formatRunsheetBillPeriod } from "./format-runsheet-bill-period";

describe("formatRunsheetBillPeriod", () => {
  it("formats both dates joined by TO", () => {
    expect(formatRunsheetBillPeriod("2026-08-01", "2026-08-31")).toBe("01.08.2026 TO 31.08.2026");
  });

  it("returns an empty string when either date is missing", () => {
    expect(formatRunsheetBillPeriod(null, "2026-08-31")).toBe("");
    expect(formatRunsheetBillPeriod("2026-08-01", null)).toBe("");
    expect(formatRunsheetBillPeriod(null, null)).toBe("");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/runsheet-bill/format-runsheet-bill-period.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/runsheet-bill/format-runsheet-bill-period.ts
import { formatDisplayDate } from "@/lib/format-date";

export function formatRunsheetBillPeriod(periodFrom: string | null, periodTo: string | null): string {
  if (!periodFrom || !periodTo) return "";
  return `${formatDisplayDate(periodFrom)} TO ${formatDisplayDate(periodTo)}`;
}
```

```typescript
// src/lib/constants/runsheet-bill-list.ts
export const RUNSHEET_BILL_LIST_PAGE_TITLE = "IOCL Runsheet Bills";
export const RUNSHEET_BILL_LIST_NEW_BILL_LABEL = "+ New Runsheet Bill";
export const RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE = "No Runsheet Bills yet.";
export const RUNSHEET_BILL_LIST_EDIT_LABEL = "Edit";
export const RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL = "View / Print";
export const RUNSHEET_BILL_LIST_STATEMENT_OF_BILLS_SHORTCUT_LABEL = "View in Statement of Bills";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/runsheet-bill/format-runsheet-bill-period.test.ts`
Expected: PASS (both tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/constants/runsheet-bill-list.ts src/lib/runsheet-bill/format-runsheet-bill-period.ts src/lib/runsheet-bill/format-runsheet-bill-period.test.ts
git commit -m "feat: add runsheet bill list constants and period formatter"
```

---

### Task 3: `RunsheetBillListTable` component (read-only: Edit link only)

**Files:**
- Create: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Test: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`

**Interfaces:**
- Consumes: `RunsheetBillListRow` (Task 1), `formatRunsheetBillPeriod` (Task 2), `formatCurrency` from `@/lib/format-currency` (existing), `formatDisplayDate` from `@/lib/format-date` (existing), `bucketBillingStatus`/`BILLING_STATUS_BADGE_VARIANT`/`BILLING_STATUS_LABEL` from `@/lib/constants/status` (existing), `Table`/`TableHeader`/`TableBody`/`TableRow`/`TableHead`/`TableCell`/`TableCellMono` from `@/components/ui/table` (existing), `Badge` from `@/components/ui/badge` (existing), `Link` from `next/link`, `RUNSHEET_BILL_LIST_*` constants (Task 2).
- Produces: `export function RunsheetBillListTable({ rows }: { rows: RunsheetBillListRow[] }): JSX.Element` — this task renders only the data columns + an Edit link per row (`/generate-bill/runsheet-bill/{id}/edit`); the Payment/Delete/View-Print actions column is added in later sub-phases as additive props, not a rewrite, per the Interfaces note in Task 5/7/9 below.

Columns in order: IOCL Bill No., Bill No., Date, Supplier, Site, Period, Total Amount, Payment Status, Actions.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/generate-bill/runsheet-bill-list-table.test.tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RunsheetBillListTable } from "./runsheet-bill-list-table";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";

const ROWS: RunsheetBillListRow[] = [
  {
    id: "bill-1",
    iocl_bill_number: "IOCL-1",
    bill_no: null,
    bill_date: "2026-08-01",
    supplier_name: "SHREE DATTA CARRIERS",
    site_label: "Koyali Terminal",
    period_from: "2026-08-01",
    period_to: "2026-08-31",
    total_amount: 1000,
    payment_status: null,
  },
];

describe("RunsheetBillListTable", () => {
  it("renders the empty state when there are no rows", () => {
    render(<RunsheetBillListTable rows={[]} />);
    expect(screen.getByText("No Runsheet Bills yet.")).toBeInTheDocument();
  });

  it("renders a row with formatted period, currency, and an Edit link to the 3A edit route", () => {
    render(<RunsheetBillListTable rows={ROWS} />);

    expect(screen.getByText("IOCL-1")).toBeInTheDocument();
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("01.08.2026 TO 31.08.2026")).toBeInTheDocument();
    expect(screen.getByText("₹1,000.00")).toBeInTheDocument();

    const editLink = screen.getByRole("link", { name: "Edit" });
    expect(editLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/edit");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/components/generate-bill/runsheet-bill-list-table.tsx
"use client";

import Link from "next/link";
import { Table, TableBody, TableCell, TableCellMono, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import { RUNSHEET_BILL_LIST_EDIT_LABEL, RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE } from "@/lib/constants/runsheet-bill-list";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";

const RUNSHEET_BILL_LIST_COLUMN_COUNT = 9;

function StatusBadge({ status }: { status: string | null }) {
  const bucket = bucketBillingStatus(status ?? "");
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

type RunsheetBillListTableProps = {
  rows: RunsheetBillListRow[];
};

export function RunsheetBillListTable({ rows }: RunsheetBillListTableProps) {
  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead>IOCL Bill No.</TableHead>
              <TableHead>Bill No.</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Site</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Payment Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={RUNSHEET_BILL_LIST_COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
                  {RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                  <TableCell>{row.iocl_bill_number ?? ""}</TableCell>
                  <TableCell>{row.bill_no ?? ""}</TableCell>
                  <TableCell>{formatDisplayDate(row.bill_date)}</TableCell>
                  <TableCell>{row.supplier_name ?? ""}</TableCell>
                  <TableCell>{row.site_label ?? ""}</TableCell>
                  <TableCell>{formatRunsheetBillPeriod(row.period_from, row.period_to)}</TableCell>
                  <TableCellMono className="text-right">{formatCurrency(row.total_amount)}</TableCellMono>
                  <TableCell>
                    <StatusBadge status={row.payment_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={`/generate-bill/runsheet-bill/${row.id}/edit`} className="text-sm text-primary hover:underline">
                      {RUNSHEET_BILL_LIST_EDIT_LABEL}
                    </Link>
                  </TableCell>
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

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: PASS (both tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx
git commit -m "feat: add read-only runsheet bill list table"
```

---

### Task 4: List route + landing page link

**Files:**
- Create: `src/app/(shell)/generate-bill/runsheet-bill/page.tsx`
- Modify: `src/app/(shell)/generate-bill/page.tsx`

**Interfaces:**
- Consumes: `getActiveRunsheetBills` (Task 1), `RunsheetBillListTable` (Task 3), `RUNSHEET_BILL_LIST_*` constants (Task 2), existing `Link`/`Button` conventions.
- Produces: the list route; also changes the `/generate-bill` "IOCL Runsheet Bill" tile's link target from `/generate-bill/runsheet-bill/new` (3A's temporary direct-to-form link, since no list existed yet) to `/generate-bill/runsheet-bill` (the new list, which itself links to `new`).

- [ ] **Step 1: Write the list route**

```typescript
// src/app/(shell)/generate-bill/runsheet-bill/page.tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RunsheetBillListTable } from "@/components/generate-bill/runsheet-bill-list-table";
import { getActiveRunsheetBills } from "@/lib/supabase/queries/runsheet-bills";
import { RUNSHEET_BILL_LIST_NEW_BILL_LABEL, RUNSHEET_BILL_LIST_PAGE_TITLE } from "@/lib/constants/runsheet-bill-list";

export default async function RunsheetBillListPage() {
  const rows = await getActiveRunsheetBills();

  return (
    <div className="flex flex-col gap-4 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{RUNSHEET_BILL_LIST_PAGE_TITLE}</h1>
        <Link href="/generate-bill/runsheet-bill/new">
          <Button>{RUNSHEET_BILL_LIST_NEW_BILL_LABEL}</Button>
        </Link>
      </div>
      <RunsheetBillListTable rows={rows} />
    </div>
  );
}
```

- [ ] **Step 2: Update the landing page tile's link**

Find the `<Link href="/generate-bill/runsheet-bill/new">` wrapping the `GENERATE_BILL_TILE_RUNSHEET_TITLE` card in `src/app/(shell)/generate-bill/page.tsx` (added in sub-plan 3A Task 11) and change its `href` to `/generate-bill/runsheet-bill`.

- [ ] **Step 3: Verify the app builds**

Run: `npx tsc --noEmit`
Expected: no new type errors.

- [ ] **Step 4: Manually verify via the `run` skill**

Start the dev server: `/generate-bill` → click the Runsheet Bill tile → lands on `/generate-bill/runsheet-bill` showing the list (empty state if no bills exist yet, or real rows if 3A's manual verification left any behind) → "+ New Runsheet Bill" goes to the existing 3A create form → after creating a bill there, navigating back to the list shows it.

- [ ] **Step 5: Commit**

```bash
git add "src/app/(shell)/generate-bill/runsheet-bill/page.tsx" "src/app/(shell)/generate-bill/page.tsx"
git commit -m "feat: add runsheet bill list route, link landing page tile to it"
```

---

### Sub-phase 3B-i checkpoint

Run the full suite and check in before continuing to 3B-ii:

```bash
npx vitest run
npx tsc --noEmit
```

---

## Sub-phase 3B-ii — Payment Prompt wiring (bill → linked SoB cascade)

**Scope:** adds the Payment Status column's live dropdown, reusing the exact `Select → PaymentPromptDialog` pattern from `statement-of-bill-update-payment-control.tsx`, with one addition: the update action also pushes the same status/amount/details onto the bill's linked `statement_of_bills` row (found via `linked_bill_id = id`).

### Task 5: `updateRunsheetBillPayment` action (with SoB cascade)

**Files:**
- Create: `src/lib/actions/update-runsheet-bill-payment.ts`
- Test: `src/lib/actions/update-runsheet-bill-payment.test.ts`
- Modify: `src/lib/constants/runsheet-bill-list.ts` (add action log labels/errors/success message)

**Interfaces:**
- Consumes: `getCurrentProfile`/`hasRole`/`USER_ROLE_ADMIN`/`USER_ROLE_USER`/`NOT_AUTHORIZED_ERROR` (existing), `RUNSHEET_BILLS_TABLE` (Task 1), `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills` (existing).
- Produces:

```typescript
export type UpdateRunsheetBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateRunsheetBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateRunsheetBillPaymentArgs = {
  id: string;
  status: UpdateRunsheetBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

export async function updateRunsheetBillPayment(args: UpdateRunsheetBillPaymentArgs): Promise<UpdateRunsheetBillPaymentResult>;
```

Behavior mirrors `updateStatementOfBillPayment` exactly for the trim/uppercase/optional-field rules, with one extra step: after a successful update to `runsheet_bills`, it also updates the `statement_of_bills` row where `linked_bill_id = id` with the same `payment_status`/`amt_received`/`payment_details` payload. If the `runsheet_bills` update fails, return the error immediately without touching `statement_of_bills`. If the `runsheet_bills` update succeeds but no linked SoB row exists (`linked_bill_id` match returns zero rows), that is not an error — not every legacy/edge-case bill is guaranteed to have one, and this action's job is the bill's own status; log a warning but still return `{ success: true }`.

- [ ] **Step 1: Add action constants**

```typescript
// src/lib/constants/runsheet-bill-list.ts (append)
export const UPDATE_RUNSHEET_BILL_PAYMENT_ACTION_LOG_LABEL = "update_runsheet_bill_payment";
export const UPDATE_RUNSHEET_BILL_PAYMENT_ERROR_WRITE_FAILED = "Could not update payment status. Please try again.";
export const UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE = "Payment status updated.";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/lib/actions/update-runsheet-bill-payment.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

const mockRunsheetEq = vi.fn();
const mockRunsheetUpdate = vi.fn(() => ({ eq: mockRunsheetEq }));
const mockSobEq = vi.fn();
const mockSobUpdate = vi.fn(() => ({ eq: mockSobEq }));
const mockFrom = vi.fn((table: string) =>
  table === "runsheet_bills" ? { update: mockRunsheetUpdate } : { update: mockSobUpdate },
);
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("updateRunsheetBillPayment", () => {
  beforeEach(() => {
    mockRunsheetEq.mockReset();
    mockRunsheetUpdate.mockClear();
    mockSobEq.mockReset();
    mockSobUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects an unauthorized caller without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "other-1", role: USER_ROLE_OTHER });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Payment Received",
      amountReceived: "1000",
      paymentDetails: "cash",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("updates the bill then cascades the same payload to its linked statement_of_bills row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Payment Received",
      amountReceived: "1000",
      paymentDetails: "cash via cheque",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockRunsheetUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 1000,
      payment_details: "CASH VIA CHEQUE",
    });
    expect(mockRunsheetEq).toHaveBeenCalledWith("id", "bill-1");

    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    expect(mockSobUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 1000,
      payment_details: "CASH VIA CHEQUE",
    });
    expect(mockSobEq).toHaveBeenCalledWith("linked_bill_id", "bill-1");
  });

  it("returns a write-failed error and does not touch statement_of_bills when the bill update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "Could not update payment status. Please try again." });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it("omits amt_received/payment_details when left blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    await updateRunsheetBillPayment({ id: "bill-1", status: "Partial Paid", amountReceived: "", paymentDetails: "" });

    expect(mockRunsheetUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
    expect(mockSobUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/actions/update-runsheet-bill-payment.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 4: Write the implementation**

```typescript
// src/lib/actions/update-runsheet-bill-payment.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  UPDATE_RUNSHEET_BILL_PAYMENT_ACTION_LOG_LABEL,
  UPDATE_RUNSHEET_BILL_PAYMENT_ERROR_WRITE_FAILED,
} from "@/lib/constants/runsheet-bill-list";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

const RUNSHEET_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateRunsheetBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateRunsheetBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateRunsheetBillPaymentArgs = {
  id: string;
  status: UpdateRunsheetBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

function buildPaymentUpdatePayload(
  status: UpdateRunsheetBillPaymentStatus,
  amountReceived: string,
  paymentDetails: string,
): { payment_status: string; amt_received?: number; payment_details?: string } {
  const trimmedAmount = amountReceived.trim();
  const trimmedDetails = paymentDetails.trim();

  const payload: { payment_status: string; amt_received?: number; payment_details?: string } = {
    payment_status: status.toUpperCase(),
  };
  if (trimmedAmount.length > 0) payload.amt_received = Number(trimmedAmount);
  if (trimmedDetails.length > 0) payload.payment_details = trimmedDetails.toUpperCase();
  return payload;
}

export async function updateRunsheetBillPayment({
  id,
  status,
  amountReceived,
  paymentDetails,
}: UpdateRunsheetBillPaymentArgs): Promise<UpdateRunsheetBillPaymentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, RUNSHEET_BILL_PAYMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const updatePayload = buildPaymentUpdatePayload(status, amountReceived, paymentDetails);
  const supabase = await createSupabaseServerClient();

  const { error: billError } = await supabase.from(RUNSHEET_BILLS_TABLE).update(updatePayload).eq("id", id);
  if (billError) {
    return { success: false, error: UPDATE_RUNSHEET_BILL_PAYMENT_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .update(updatePayload)
    .eq("linked_bill_id", id);
  if (sobError) {
    console.error(
      JSON.stringify({
        action: UPDATE_RUNSHEET_BILL_PAYMENT_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: sobError.message,
        note: "linked statement_of_bills row update failed",
        timestamp: new Date().toISOString(),
      }),
    );
  }

  console.log(
    JSON.stringify({
      action: UPDATE_RUNSHEET_BILL_PAYMENT_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/actions/update-runsheet-bill-payment.test.ts`
Expected: PASS (all 4 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/update-runsheet-bill-payment.ts src/lib/actions/update-runsheet-bill-payment.test.ts src/lib/constants/runsheet-bill-list.ts
git commit -m "feat: add update-runsheet-bill-payment action with linked SoB cascade"
```

---

### Task 6: `RunsheetBillUpdatePaymentControl` component + wire into the list table

**Files:**
- Create: `src/components/generate-bill/runsheet-bill-update-payment-control.tsx`
- Test: `src/components/generate-bill/runsheet-bill-update-payment-control.test.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`
- Modify: `src/app/(shell)/generate-bill/runsheet-bill/page.tsx`
- Modify: `src/lib/constants/statement-of-bills.ts` (reuse existing `UPDATE_PAYMENT_CONTROL_PLACEHOLDER`/`UPDATE_PAYMENT_OPTION_*` constants — see note below)

**Interfaces:**
- Consumes: `updateRunsheetBillPayment` (Task 5), `PaymentPromptDialog`/`PaymentPromptStatus`/`PaymentPromptSubmitResult` (existing, `@/components/shared/payment-prompt-dialog`), `Select`/`SelectTrigger`/`SelectContent`/`SelectItem`/`SelectValue` (existing), `UPDATE_PAYMENT_CONTROL_PLACEHOLDER`/`UPDATE_PAYMENT_OPTION_PARTIAL`/`UPDATE_PAYMENT_OPTION_PENDING`/`UPDATE_PAYMENT_OPTION_RECEIVED` from `@/lib/constants/statement-of-bills` (existing — these are already generic "payment status option" labels, not Statement-of-Bills-specific text, so this task reuses them directly rather than duplicating identical string constants under a Runsheet-specific name, per CLAUDE.md's DRY rule), `UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE` (Task 5).
- Produces: `export function RunsheetBillUpdatePaymentControl({ billId, onUpdated }: { billId: string; onUpdated: () => void }): JSX.Element` — structurally identical to `StatementOfBillUpdatePaymentControl`, calling `updateRunsheetBillPayment` instead of `updateStatementOfBillPayment`.

Also modifies `RunsheetBillListTable` to accept a `currentUserRole: UserRole | null` prop, render the Actions column's payment control when `currentUserRole` is Admin or User (reusing the exact `canUpdatePayment` gating check from `StatementOfBillsTable`), and accept an `onRowChanged: () => void` callback passed through from the list page (triggering a router refresh). The list route (`page.tsx`) becomes responsible for fetching `getCurrentProfile()` and passing `currentUserRole` down — see Step 4.

- [ ] **Step 1: Write the failing test for the control**

```typescript
// src/components/generate-bill/runsheet-bill-update-payment-control.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunsheetBillUpdatePaymentControl } from "./runsheet-bill-update-payment-control";

const mockUpdateRunsheetBillPayment = vi.fn();
vi.mock("@/lib/actions/update-runsheet-bill-payment", () => ({
  updateRunsheetBillPayment: (...args: unknown[]) => mockUpdateRunsheetBillPayment(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillUpdatePaymentControl", () => {
  it("opens the Payment Prompt for Payment Received and submits the amount/details to the action", async () => {
    mockUpdateRunsheetBillPayment.mockResolvedValue({ success: true });
    const onUpdated = vi.fn();
    render(<RunsheetBillUpdatePaymentControl billId="bill-1" onUpdated={onUpdated} />);

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Received"));

    await userEvent.type(screen.getByLabelText("Amount Received"), "1000");
    await userEvent.type(screen.getByLabelText("Payment Details"), "cash");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(mockUpdateRunsheetBillPayment).toHaveBeenCalledWith({
        id: "bill-1",
        status: "Payment Received",
        amountReceived: "1000",
        paymentDetails: "CASH",
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });

  it("treats Payment Pending as a no-op that does not open the prompt", async () => {
    render(<RunsheetBillUpdatePaymentControl billId="bill-1" onUpdated={vi.fn()} />);

    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByText("Payment Pending"));

    expect(screen.queryByText("Amount Received")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-update-payment-control.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/components/generate-bill/runsheet-bill-update-payment-control.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  PaymentPromptDialog,
  type PaymentPromptStatus,
  type PaymentPromptSubmitResult,
} from "@/components/shared/payment-prompt-dialog";
import {
  updateRunsheetBillPayment,
  type UpdateRunsheetBillPaymentStatus,
} from "@/lib/actions/update-runsheet-bill-payment";
import {
  UPDATE_PAYMENT_CONTROL_PLACEHOLDER,
  UPDATE_PAYMENT_OPTION_PARTIAL,
  UPDATE_PAYMENT_OPTION_PENDING,
  UPDATE_PAYMENT_OPTION_RECEIVED,
} from "@/lib/constants/statement-of-bills";
import { UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type PendingSelection = typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED;

const PAYMENT_PROMPT_STATUS_BY_SELECTION: Record<
  PendingSelection,
  { promptStatus: PaymentPromptStatus; actionStatus: UpdateRunsheetBillPaymentStatus }
> = {
  [UPDATE_PAYMENT_OPTION_PARTIAL]: { promptStatus: "partial", actionStatus: "Partial Paid" },
  [UPDATE_PAYMENT_OPTION_RECEIVED]: { promptStatus: "received", actionStatus: "Payment Received" },
};

type RunsheetBillUpdatePaymentControlProps = {
  billId: string;
  onUpdated: () => void;
};

export function RunsheetBillUpdatePaymentControl({ billId, onUpdated }: RunsheetBillUpdatePaymentControlProps) {
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);

  function handleSelectionChange(value: string) {
    if (value === UPDATE_PAYMENT_OPTION_PENDING) return;
    setPendingSelection(value as PendingSelection);
  }

  async function handleSubmit(amountReceived: string, paymentDetails: string): Promise<PaymentPromptSubmitResult> {
    if (!pendingSelection) return { success: false, error: "Select a payment status first." };

    const result = await updateRunsheetBillPayment({
      id: billId,
      status: PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].actionStatus,
      amountReceived,
      paymentDetails,
    });

    if (!result.success) return result;

    toast.success(UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE);
    onUpdated();
    return result;
  }

  return (
    <>
      <Select value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} onValueChange={handleSelectionChange}>
        <SelectTrigger className="h-7 w-40 text-xs" aria-label={UPDATE_PAYMENT_CONTROL_PLACEHOLDER}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} disabled>
            {UPDATE_PAYMENT_CONTROL_PLACEHOLDER}
          </SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PENDING}>{UPDATE_PAYMENT_OPTION_PENDING}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PARTIAL}>{UPDATE_PAYMENT_OPTION_PARTIAL}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_RECEIVED}>{UPDATE_PAYMENT_OPTION_RECEIVED}</SelectItem>
        </SelectContent>
      </Select>

      {pendingSelection && (
        <PaymentPromptDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingSelection(null);
          }}
          status={PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].promptStatus}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}
```

- [ ] **Step 4: Wire the control into the list table and route**

In `src/components/generate-bill/runsheet-bill-list-table.tsx`: add `currentUserRole: UserRole | null` and `onRowChanged: () => void` props; import `USER_ROLE_ADMIN`, `USER_ROLE_USER`, `type UserRole` from `@/lib/constants/auth` and `RunsheetBillUpdatePaymentControl`; compute `const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;`; render `{canUpdatePayment && <RunsheetBillUpdatePaymentControl billId={row.id} onUpdated={onRowChanged} />}` inside the existing Actions cell, alongside the Edit link.

The component must become `"use client"` already is; the list route (`src/app/(shell)/generate-bill/runsheet-bill/page.tsx`) is a Server Component and cannot hold `onRowChanged` state directly, so wrap the table in a small client boundary the same way `StatementOfBillsSection` wraps `StatementOfBillsTable` for the Statement of Bills page: create `src/components/generate-bill/runsheet-bill-list-section.tsx`:

```typescript
// src/components/generate-bill/runsheet-bill-list-section.tsx
"use client";

import { useRouter } from "next/navigation";
import { RunsheetBillListTable } from "./runsheet-bill-list-table";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";
import type { UserRole } from "@/lib/constants/auth";

type RunsheetBillListSectionProps = {
  rows: RunsheetBillListRow[];
  currentUserRole: UserRole | null;
};

export function RunsheetBillListSection({ rows, currentUserRole }: RunsheetBillListSectionProps) {
  const router = useRouter();

  return <RunsheetBillListTable rows={rows} currentUserRole={currentUserRole} onRowChanged={() => router.refresh()} />;
}
```

Update `src/app/(shell)/generate-bill/runsheet-bill/page.tsx` to fetch `getCurrentProfile()` (existing helper, same pattern as `(shell)/layout.tsx`) alongside `getActiveRunsheetBills()`, and render `<RunsheetBillListSection rows={rows} currentUserRole={profile?.role ?? null} />` in place of the direct `<RunsheetBillListTable rows={rows} />` call.

- [ ] **Step 5: Update the list table's existing test for the new required props**

Update `src/components/generate-bill/runsheet-bill-list-table.test.tsx`: pass `currentUserRole={null}` and `onRowChanged={vi.fn()}` to both existing `render(...)` calls (payment control is hidden for `null`/other roles, so the two existing assertions are unaffected), then add:

```typescript
// append to src/components/generate-bill/runsheet-bill-list-table.test.tsx
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";

// ...inside describe("RunsheetBillListTable", () => { ... }):
it("shows the payment control for admin/user roles and hides it otherwise", () => {
  const { rerender } = render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);
  expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

  rerender(<RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
  expect(screen.getByRole("combobox")).toBeInTheDocument();
});
```

- [ ] **Step 6: Run tests to verify everything passes**

Run: `npx vitest run src/components/generate-bill/`
Expected: PASS (all tests in the directory)

- [ ] **Step 7: Manually verify via the `run` skill**

Start the dev server as an Admin/User account, open `/generate-bill/runsheet-bill`, select "Payment Received" on a row, submit the Payment Prompt, confirm the row's badge updates after refresh and (via Supabase dashboard or the Statement of Bills page) confirm the linked SoB row's payment status also updated.

- [ ] **Step 8: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-update-payment-control.tsx src/components/generate-bill/runsheet-bill-update-payment-control.test.tsx src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx src/components/generate-bill/runsheet-bill-list-section.tsx "src/app/(shell)/generate-bill/runsheet-bill/page.tsx"
git commit -m "feat: wire Payment Prompt into runsheet bill list with SoB cascade"
```

---

### Sub-phase 3B-ii checkpoint

Run the full suite and check in before continuing to 3B-iii:

```bash
npx vitest run
npx tsc --noEmit
```

---

## Sub-phase 3B-iii — Admin-only delete (cascades to linked SoB row)

**Scope:** adds a Delete action to the list, soft-deleting the bill and its linked Statement of Bills row together. Mirrors `deleteStatementOfBillRow`/`DeleteStatementOfBillRowButton` exactly, with the one addition of the cascade.

### Task 7: `deleteRunsheetBill` action (with SoB cascade)

**Files:**
- Create: `src/lib/actions/delete-runsheet-bill.ts`
- Test: `src/lib/actions/delete-runsheet-bill.test.ts`
- Modify: `src/lib/constants/runsheet-bill-list.ts` (add action log label/error/success message)

**Interfaces:**
- Consumes: `getCurrentProfile`/`hasRole`/`USER_ROLE_ADMIN`/`NOT_AUTHORIZED_ERROR` (existing), `RUNSHEET_BILLS_TABLE` (Task 1), `STATEMENT_OF_BILLS_TABLE` (existing).
- Produces:

```typescript
export type DeleteRunsheetBillResult = { success: true } | { success: false; error: string };
export async function deleteRunsheetBill({ id }: { id: string }): Promise<DeleteRunsheetBillResult>;
```

Sets `deleted_at` on both the `runsheet_bills` row (by `id`) and the `statement_of_bills` row where `linked_bill_id = id`, using the same timestamp for both so the two soft-deletes are traceable as one logical operation. If the bill update fails, return the error and do not touch `statement_of_bills`. If the SoB cascade update fails after the bill succeeded, log the failure (same non-fatal pattern as Task 5) but still return `{ success: true }` — the bill itself is already correctly deleted, and a dangling non-deleted SoB row here is the same edge case the Phase 6 Trash design doc already commits to handling generically, not a new failure mode this action needs to solve.

- [ ] **Step 1: Add action constants**

```typescript
// src/lib/constants/runsheet-bill-list.ts (append)
export const DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL = "delete_runsheet_bill";
export const DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED = "Could not delete the bill. Please try again.";
export const DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE = "Runsheet bill deleted.";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/lib/actions/delete-runsheet-bill.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_USER } from "@/lib/constants/auth";

const mockRunsheetEq = vi.fn();
const mockRunsheetUpdate = vi.fn(() => ({ eq: mockRunsheetEq }));
const mockSobEq = vi.fn();
const mockSobUpdate = vi.fn(() => ({ eq: mockSobEq }));
const mockFrom = vi.fn((table: string) =>
  table === "runsheet_bills" ? { update: mockRunsheetUpdate } : { update: mockSobUpdate },
);
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteRunsheetBill", () => {
  beforeEach(() => {
    mockRunsheetEq.mockReset();
    mockRunsheetUpdate.mockClear();
    mockSobEq.mockReset();
    mockSobUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects a non-admin caller without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the bill and cascades to its linked statement_of_bills row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: "admin" });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockRunsheetEq).toHaveBeenCalledWith("id", "bill-1");
    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    expect(mockSobEq).toHaveBeenCalledWith("linked_bill_id", "bill-1");

    const [runsheetPayload] = mockRunsheetUpdate.mock.calls[0];
    const [sobPayload] = mockSobUpdate.mock.calls[0];
    expect(runsheetPayload.deleted_at).toBe(sobPayload.deleted_at);
  });

  it("returns a write-failed error and does not touch statement_of_bills when the bill delete fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: "admin" });
    mockRunsheetEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the bill. Please try again." });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/actions/delete-runsheet-bill.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 4: Write the implementation**

```typescript
// src/lib/actions/delete-runsheet-bill.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
  DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED,
} from "@/lib/constants/runsheet-bill-list";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

export type DeleteRunsheetBillResult = { success: true } | { success: false; error: string };

export async function deleteRunsheetBill({ id }: { id: string }): Promise<DeleteRunsheetBillResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error: billError } = await supabase.from(RUNSHEET_BILLS_TABLE).update({ deleted_at: deletedAt }).eq("id", id);
  if (billError) {
    return { success: false, error: DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED };
  }

  const { error: sobError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("linked_bill_id", id);
  if (sobError) {
    console.error(
      JSON.stringify({
        action: DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
        billId: id,
        actorId: profile.id,
        error: sobError.message,
        note: "linked statement_of_bills row soft-delete failed",
        timestamp: deletedAt,
      }),
    );
  }

  console.log(
    JSON.stringify({
      action: DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL,
      billId: id,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/actions/delete-runsheet-bill.test.ts`
Expected: PASS (all 3 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/delete-runsheet-bill.ts src/lib/actions/delete-runsheet-bill.test.ts src/lib/constants/runsheet-bill-list.ts
git commit -m "feat: add delete-runsheet-bill action with linked SoB cascade"
```

---

### Task 8: `DeleteRunsheetBillButton` component + wire into the list table

**Files:**
- Create: `src/components/generate-bill/delete-runsheet-bill-button.tsx`
- Test: `src/components/generate-bill/delete-runsheet-bill-button.test.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`

**Interfaces:**
- Consumes: `deleteRunsheetBill` (Task 7), `ConfirmDeleteDialog` (existing, `@/components/shared/confirm-delete-dialog`), `DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE` (Task 7), `Trash2` icon from `lucide-react` (existing), `toast` from `sonner` (existing).
- Produces: `export function DeleteRunsheetBillButton({ billId, billLabel, onDeleted }: { billId: string; billLabel: string; onDeleted: () => void }): JSX.Element` — structurally identical to `DeleteStatementOfBillRowButton`.

Also modifies `RunsheetBillListTable` to render the delete button in the Actions cell only when `currentUserRole === USER_ROLE_ADMIN`, using `row.iocl_bill_number ?? row.bill_no ?? row.id` as `billLabel` (mirrors the `row.bill_no ?? row.id` fallback chain already used in `StatementOfBillsTable`, extended one level since Runsheet Bill has two possible human-readable identifiers).

- [ ] **Step 1: Write the failing test for the button**

```typescript
// src/components/generate-bill/delete-runsheet-bill-button.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteRunsheetBillButton } from "./delete-runsheet-bill-button";

const mockDeleteRunsheetBill = vi.fn();
vi.mock("@/lib/actions/delete-runsheet-bill", () => ({
  deleteRunsheetBill: (...args: unknown[]) => mockDeleteRunsheetBill(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("DeleteRunsheetBillButton", () => {
  it("confirms then calls deleteRunsheetBill and onDeleted", async () => {
    mockDeleteRunsheetBill.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(<DeleteRunsheetBillButton billId="bill-1" billLabel="IOCL-1" onDeleted={onDeleted} />);

    await userEvent.click(screen.getByRole("button", { name: "Delete IOCL-1" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => {
      expect(mockDeleteRunsheetBill).toHaveBeenCalledWith({ id: "bill-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/generate-bill/delete-runsheet-bill-button.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/components/generate-bill/delete-runsheet-bill-button.tsx
"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type DeleteRunsheetBillButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
};

export function DeleteRunsheetBillButton({ billId, billLabel, onDeleted }: DeleteRunsheetBillButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteRunsheetBill({ id: billId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE);
    onDeleted();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${billLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${billLabel}"? This bill and its linked Statement of Bills row will be soft-deleted.`}
      />
    </>
  );
}
```

- [ ] **Step 4: Wire the delete button into the list table**

In `src/components/generate-bill/runsheet-bill-list-table.tsx`: import `USER_ROLE_ADMIN` (already imported for the payment control) and `DeleteRunsheetBillButton`; compute `const canDelete = currentUserRole === USER_ROLE_ADMIN;`; render `{canDelete && <DeleteRunsheetBillButton billId={row.id} billLabel={row.iocl_bill_number ?? row.bill_no ?? row.id} onDeleted={onRowChanged} />}` in the Actions cell alongside the Edit link and payment control.

- [ ] **Step 5: Update the list table's existing test**

Append to `src/components/generate-bill/runsheet-bill-list-table.test.tsx`:

```typescript
// append inside describe("RunsheetBillListTable", () => { ... })
it("shows the delete button only for admin", () => {
  const { rerender } = render(
    <RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_USER} onRowChanged={vi.fn()} />,
  );
  expect(screen.queryByRole("button", { name: "Delete IOCL-1" })).not.toBeInTheDocument();

  rerender(<RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Delete IOCL-1" })).toBeInTheDocument();
});
```

(add `USER_ROLE_USER` to the existing `@/lib/constants/auth` import at the top of the test file)

- [ ] **Step 6: Run tests to verify everything passes**

Run: `npx vitest run src/components/generate-bill/`
Expected: PASS (all tests)

- [ ] **Step 7: Manually verify via the `run` skill**

As Admin: delete a Runsheet Bill from the list, confirm it disappears from both the Runsheet Bill list and (via a page refresh) the Statement of Bills table. As User: confirm no delete button is visible.

- [ ] **Step 8: Commit**

```bash
git add src/components/generate-bill/delete-runsheet-bill-button.tsx src/components/generate-bill/delete-runsheet-bill-button.test.tsx src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx
git commit -m "feat: wire admin-only delete into runsheet bill list with SoB cascade"
```

---

### Sub-phase 3B-iii checkpoint

Run the full suite and check in before continuing to 3B-iv:

```bash
npx vitest run
npx tsc --noEmit
```

---

## Sub-phase 3B-iv — Print/invoice view + Excel export

**Scope:** the formatted invoice layout (spec §5.2 Print/View) and its two actions: browser Print and raw/unstyled Excel export. This is the only sub-phase touching `line_items`/`amount_in_words`/full addresses, so it's isolated from the leaner list-view columns used in 3B-i through 3B-iii.

### Task 9: `exportRunsheetBillXlsx` action

**Files:**
- Create: `src/lib/actions/export-runsheet-bill-xlsx.ts`
- Test: `src/lib/actions/export-runsheet-bill-xlsx.test.ts`

**Interfaces:**
- Consumes: `ExcelJS` (existing dependency), `RunsheetBillRecord`/`RunsheetBillLineItemRow` types (sub-plan 3A, `@/lib/supabase/queries/runsheet-bill-by-id`).
- Produces:

```typescript
export type ExportRunsheetBillXlsxResult = { success: true; base64: string } | { success: false; error: string };
export async function exportRunsheetBillXlsx(bill: RunsheetBillRecord): Promise<ExportRunsheetBillXlsxResult>;
```

Builds one worksheet, raw/unstyled per spec §5.2's explicit "no borders, add your own" intent (mirrors `exportStatementOfBillsXlsx`'s lack of cell styling beyond a bold header row): a header block (bill number, date, supplier, site, period, GSTIN fields) as key/value rows, then a `Sr.No / Description / Amount` table for `line_items`, then a totals row with `total_amount` and `amount_in_words`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/actions/export-runsheet-bill-xlsx.test.ts
import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { exportRunsheetBillXlsx } from "./export-runsheet-bill-xlsx";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const BILL: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-1",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: null,
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "SOME ADDRESS",
  site_label: "Koyali Terminal",
  site_address: "KOYALI TERMINAL, GUJRAT",
  gstin_na: "Not Applicable",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "",
  line_items: [{ id: "li-1", srNo: 1, description: "Koyali Terminal Transport  BILL for the period of  01.08.2026 TO 31.08.2026", amount: 1000 }],
};

describe("exportRunsheetBillXlsx", () => {
  it("produces a workbook with the bill's line items and total", async () => {
    const result = await exportRunsheetBillXlsx(BILL);

    expect(result.success).toBe(true);
    if (!result.success) return;

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(result.base64, "base64"));
    const worksheet = workbook.worksheets[0];

    const rowsText = worksheet
      .getSheetValues()
      .flat()
      .filter((value): value is string | number => value !== undefined && value !== null)
      .map(String);

    expect(rowsText).toContain("IOCL-1");
    expect(rowsText).toContain("SHREE DATTA CARRIERS");
    expect(rowsText.some((value) => value.includes("Koyali Terminal Transport"))).toBe(true);
    expect(rowsText).toContain(1000);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/actions/export-runsheet-bill-xlsx.test.ts`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/actions/export-runsheet-bill-xlsx.ts
"use server";

import ExcelJS from "exceljs";
import { amountInWords } from "@/lib/amount-in-words";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const EXPORT_WORKSHEET_NAME = "Runsheet Bill";

export type ExportRunsheetBillXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportRunsheetBillXlsx(bill: RunsheetBillRecord): Promise<ExportRunsheetBillXlsxResult> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(EXPORT_WORKSHEET_NAME);

  worksheet.addRow(["IOCL Bill Number", bill.iocl_bill_number ?? ""]);
  worksheet.addRow(["Bill No.", bill.bill_no ?? ""]);
  worksheet.addRow(["Date", bill.bill_date ?? ""]);
  worksheet.addRow(["Vendor Code", bill.vendor_code ?? ""]);
  worksheet.addRow(["Supplier Name", bill.supplier_name ?? ""]);
  worksheet.addRow(["Supplier Address", bill.supplier_address ?? ""]);
  worksheet.addRow(["Site", bill.site_label ?? ""]);
  worksheet.addRow(["Site Address", bill.site_address ?? ""]);
  worksheet.addRow(["GSTIN Number (buyer)", bill.gstin_na ?? ""]);
  worksheet.addRow(["GSTIN Number", bill.gstin_number ?? ""]);
  worksheet.addRow(["Reverse Charge Applicable", bill.reverse_charge]);
  worksheet.addRow(["Place of Supply", bill.place_of_supply ?? ""]);
  worksheet.addRow(["Bill Period", `${bill.period_from ?? ""} TO ${bill.period_to ?? ""}`]);
  worksheet.addRow(["HSN / SAC", bill.hsn_sac ?? ""]);
  worksheet.addRow([]);

  const headerRow = worksheet.addRow(["Sr.No", "Description", "Amount"]);
  headerRow.font = { bold: true };
  for (const lineItem of bill.line_items) {
    worksheet.addRow([lineItem.srNo, lineItem.description, lineItem.amount]);
  }

  const totalAmount = bill.line_items.reduce((sum, lineItem) => sum + lineItem.amount, 0);
  worksheet.addRow([]);
  worksheet.addRow(["Total Amount", "", totalAmount]);
  worksheet.addRow(["Amount in Words", amountInWords(totalAmount)]);

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/actions/export-runsheet-bill-xlsx.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/export-runsheet-bill-xlsx.ts src/lib/actions/export-runsheet-bill-xlsx.test.ts
git commit -m "feat: add raw xlsx export action for runsheet bills"
```

---

### Task 10: `RunsheetBillPrintView` component

**Files:**
- Create: `src/components/generate-bill/runsheet-bill-print-view.tsx`
- Test: `src/components/generate-bill/runsheet-bill-print-view.test.tsx`

**Interfaces:**
- Consumes: `RunsheetBillRecord` type (sub-plan 3A), `formatDisplayDate` (existing), `formatCurrency` (existing), `amountInWords` (sub-plan 3A, `@/lib/amount-in-words`).
- Produces: `export function RunsheetBillPrintView({ bill }: { bill: RunsheetBillRecord }): JSX.Element` — a `hidden print:block` container (same show-only-when-printing convention as `StatementOfBillsPrintView`'s `hidden print:table`), containing:
  - Top-right bill/date block (IOCL Bill No. / Bill No. / Date).
  - Two-column supplier-vs-recipient (IOCL) block: left column = Supplier Name/Address, GSTIN Number (buyer) (`gstin_na`, per spec §5.2's called-out print-location quirk — it appears under the supplier block despite its "(buyer)" label); right column = Site Address (the "recipient"), GSTIN Number (`gstin_number`, appears under IOCL/recipient per the same quirk), Place of Supply, Reverse Charge Applicable, HSN/SAC.
  - Bill period line (`formatDisplayDate(period_from)` TO `formatDisplayDate(period_to)`).
  - Line items table: Sr.No, Description, Amount — one row per `line_items` entry.
  - Totals block: numeric total (`formatCurrency`, summed from `line_items`) and `amountInWords(total)`.
  - Signature block: `For {supplier_name}` / `Authorized Signatory`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/generate-bill/runsheet-bill-print-view.test.tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RunsheetBillPrintView } from "./runsheet-bill-print-view";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const BILL: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-1",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: null,
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "SOME ADDRESS",
  site_label: "Koyali Terminal",
  site_address: "KOYALI TERMINAL, GUJRAT",
  gstin_na: "Not Applicable",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "",
  line_items: [{ id: "li-1", srNo: 1, description: "Koyali Terminal Transport  BILL for the period of  01.08.2026 TO 31.08.2026", amount: 1000 }],
};

describe("RunsheetBillPrintView", () => {
  it("renders the supplier block, recipient block, line items, and totals with amount-in-words", () => {
    render(<RunsheetBillPrintView bill={BILL} />);

    expect(screen.getByText("IOCL-1")).toBeInTheDocument();
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("KOYALI TERMINAL, GUJRAT")).toBeInTheDocument();
    expect(screen.getByText("Not Applicable")).toBeInTheDocument();
    expect(screen.getByText("27AAACI1681G1ZP")).toBeInTheDocument();
    expect(screen.getByText(/Koyali Terminal Transport/)).toBeInTheDocument();
    expect(screen.getByText("₹1,000.00")).toBeInTheDocument();
    expect(screen.getByText("ONE THOUSAND RUPEES ONLY")).toBeInTheDocument();
    expect(screen.getByText("For SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("Authorized Signatory")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-view.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 3: Write the implementation**

```typescript
// src/components/generate-bill/runsheet-bill-print-view.tsx
import { amountInWords } from "@/lib/amount-in-words";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

type RunsheetBillPrintViewProps = {
  bill: RunsheetBillRecord;
};

export function RunsheetBillPrintView({ bill }: RunsheetBillPrintViewProps) {
  const totalAmount = bill.line_items.reduce((sum, lineItem) => sum + lineItem.amount, 0);

  return (
    <div className="hidden print:block">
      <div className="flex justify-end text-sm">
        <div className="text-right">
          <div>{bill.iocl_bill_number}</div>
          <div>{bill.bill_no}</div>
          <div>{formatDisplayDate(bill.bill_date)}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
        <div>
          <div className="font-semibold">{bill.supplier_name}</div>
          <div>{bill.supplier_address}</div>
          <div>{bill.gstin_na}</div>
        </div>
        <div>
          <div className="font-semibold">{bill.site_label}</div>
          <div>{bill.site_address}</div>
          <div>{bill.gstin_number}</div>
          <div>{bill.place_of_supply}</div>
          <div>{bill.reverse_charge}</div>
          <div>{bill.hsn_sac}</div>
        </div>
      </div>

      <div className="mt-4 text-sm">
        {formatDisplayDate(bill.period_from)} TO {formatDisplayDate(bill.period_to)}
      </div>

      <table className="mt-4 w-full">
        <thead>
          <tr>
            <th className="border px-2 py-1 text-left text-xs">Sr.No</th>
            <th className="border px-2 py-1 text-left text-xs">Description</th>
            <th className="border px-2 py-1 text-right text-xs">Amount</th>
          </tr>
        </thead>
        <tbody>
          {bill.line_items.map((lineItem) => (
            <tr key={lineItem.id}>
              <td className="border px-2 py-1 text-xs">{lineItem.srNo}</td>
              <td className="border px-2 py-1 text-xs">{lineItem.description}</td>
              <td className="border px-2 py-1 text-right text-xs">{formatCurrency(lineItem.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 text-sm">
        <div>{amountInWords(totalAmount)}</div>
        <div className="text-right font-semibold">{formatCurrency(totalAmount)}</div>
      </div>

      <div className="mt-8 text-right text-sm">
        <div>For {bill.supplier_name}</div>
        <div className="mt-8">Authorized Signatory</div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-print-view.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-print-view.tsx src/components/generate-bill/runsheet-bill-print-view.test.tsx
git commit -m "feat: add runsheet bill print/invoice view"
```

---

### Task 11: View/Print route + wire "View / Print" and "View in Statement of Bills" into the list

**Files:**
- Create: `src/app/(shell)/generate-bill/runsheet-bill/[id]/view/page.tsx`
- Create: `src/components/generate-bill/runsheet-bill-view-actions.tsx`
- Test: `src/components/generate-bill/runsheet-bill-view-actions.test.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`

**Interfaces:**
- Consumes: `getRunsheetBillById` (sub-plan 3A), `RunsheetBillPrintView` (Task 10), `exportRunsheetBillXlsx` (Task 9), `notFound` from `next/navigation` (existing), `downloadBlob` from `@/lib/utils` (existing), `Button` (existing), `Link` from `next/link`.
- Produces:
  - The view route, a Server Component fetching the bill and rendering `RunsheetBillPrintView` plus the `RunsheetBillViewActions` client toolbar (Print button, Export Excel button, a shortcut link to `/entries?tab=statement-of-bills`).
  - `export function RunsheetBillViewActions({ bill }: { bill: RunsheetBillRecord }): JSX.Element` — Print button calling `window.print()`; Export Excel button calling `exportRunsheetBillXlsx(bill)` then `downloadBlob`-ing the result as `.xlsx` (same base64-to-Blob decode pattern as `StatementOfBillsExportDialog.handleDownloadXlsx`); a "View in Statement of Bills" link.
  - `RunsheetBillListTable` gains a "View / Print" link per row (`/generate-bill/runsheet-bill/{id}/view`), alongside Edit/payment/delete.

- [ ] **Step 1: Add view-toolbar constants**

```typescript
// src/lib/constants/runsheet-bill-list.ts (append)
export const RUNSHEET_BILL_VIEW_PRINT_BUTTON_LABEL = "Print";
export const RUNSHEET_BILL_VIEW_EXPORT_BUTTON_LABEL = "Export Excel";
export const RUNSHEET_BILL_VIEW_ERROR_EXPORT_FAILED = "Could not export the bill. Please try again.";
export const RUNSHEET_BILL_VIEW_SUCCESS_EXPORT = "Bill exported.";
export const RUNSHEET_BILL_VIEW_FILE_BASENAME = "runsheet-bill";
```

- [ ] **Step 2: Write the failing test for the view actions toolbar**

```typescript
// src/components/generate-bill/runsheet-bill-view-actions.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunsheetBillViewActions } from "./runsheet-bill-view-actions";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const mockExportRunsheetBillXlsx = vi.fn();
vi.mock("@/lib/actions/export-runsheet-bill-xlsx", () => ({
  exportRunsheetBillXlsx: (...args: unknown[]) => mockExportRunsheetBillXlsx(...args),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/utils", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  downloadBlob: vi.fn(),
}));

const BILL = { id: "bill-1", iocl_bill_number: "IOCL-1", line_items: [] } as unknown as RunsheetBillRecord;

describe("RunsheetBillViewActions", () => {
  it("calls the export action and downloads the result when Export Excel is clicked", async () => {
    mockExportRunsheetBillXlsx.mockResolvedValue({ success: true, base64: btoa("workbook-bytes") });
    render(<RunsheetBillViewActions bill={BILL} />);

    await userEvent.click(screen.getByRole("button", { name: "Export Excel" }));

    await waitFor(() => {
      expect(mockExportRunsheetBillXlsx).toHaveBeenCalledWith(BILL);
    });
  });

  it("shows a shortcut link into Statement of Bills", () => {
    render(<RunsheetBillViewActions bill={BILL} />);
    expect(screen.getByRole("link", { name: "View in Statement of Bills" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-view-actions.test.tsx`
Expected: FAIL — module does not exist.

- [ ] **Step 4: Write the implementation**

```typescript
// src/components/generate-bill/runsheet-bill-view-actions.tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { exportRunsheetBillXlsx } from "@/lib/actions/export-runsheet-bill-xlsx";
import { downloadBlob } from "@/lib/utils";
import {
  RUNSHEET_BILL_LIST_STATEMENT_OF_BILLS_SHORTCUT_LABEL,
  RUNSHEET_BILL_VIEW_ERROR_EXPORT_FAILED,
  RUNSHEET_BILL_VIEW_EXPORT_BUTTON_LABEL,
  RUNSHEET_BILL_VIEW_FILE_BASENAME,
  RUNSHEET_BILL_VIEW_PRINT_BUTTON_LABEL,
  RUNSHEET_BILL_VIEW_SUCCESS_EXPORT,
} from "@/lib/constants/runsheet-bill-list";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

type RunsheetBillViewActionsProps = {
  bill: RunsheetBillRecord;
};

export function RunsheetBillViewActions({ bill }: RunsheetBillViewActionsProps) {
  const [isExporting, setIsExporting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    const result = await exportRunsheetBillXlsx(bill);
    setIsExporting(false);

    if (!result.success) {
      toast.error(RUNSHEET_BILL_VIEW_ERROR_EXPORT_FAILED);
      return;
    }

    const binary = atob(result.base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    downloadBlob(
      new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `${RUNSHEET_BILL_VIEW_FILE_BASENAME}-${bill.iocl_bill_number ?? bill.id}.xlsx`,
    );
    toast.success(RUNSHEET_BILL_VIEW_SUCCESS_EXPORT);
  }

  return (
    <div className="flex items-center justify-between gap-2 print:hidden">
      <Link href="/entries?tab=statement-of-bills" className="text-sm text-primary hover:underline">
        {RUNSHEET_BILL_LIST_STATEMENT_OF_BILLS_SHORTCUT_LABEL}
      </Link>
      <div className="flex gap-2">
        <Button variant="outline" onClick={handleExport} disabled={isExporting}>
          {RUNSHEET_BILL_VIEW_EXPORT_BUTTON_LABEL}
        </Button>
        <Button onClick={() => window.print()}>{RUNSHEET_BILL_VIEW_PRINT_BUTTON_LABEL}</Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Write the view route**

```typescript
// src/app/(shell)/generate-bill/runsheet-bill/[id]/view/page.tsx
import { notFound } from "next/navigation";
import { RunsheetBillPrintView } from "@/components/generate-bill/runsheet-bill-print-view";
import { RunsheetBillViewActions } from "@/components/generate-bill/runsheet-bill-view-actions";
import { getRunsheetBillById } from "@/lib/supabase/queries/runsheet-bill-by-id";

type ViewRunsheetBillPageProps = { params: Promise<{ id: string }> };

export default async function ViewRunsheetBillPage({ params }: ViewRunsheetBillPageProps) {
  const { id } = await params;
  const bill = await getRunsheetBillById(id);

  if (!bill) notFound();

  return (
    <div className="flex flex-col gap-4 p-8">
      <RunsheetBillViewActions bill={bill} />
      <RunsheetBillPrintView bill={bill} />
    </div>
  );
}
```

Note: the `hidden print:block` wrapper inside `RunsheetBillPrintView` (Task 10) means the invoice content is invisible on this page's normal screen view, matching the exact hide-until-print pattern already established by `StatementOfBillsPrintView`. This is intentional and consistent with the rest of the codebase, not a bug to fix here — if a future pass wants an on-screen preview too, that is a separate, explicitly-scoped visual change.

- [ ] **Step 6: Wire "View / Print" into the list table**

In `src/components/generate-bill/runsheet-bill-list-table.tsx`: add a second `Link` in the Actions cell, `href={`/generate-bill/runsheet-bill/${row.id}/view`}`, label `RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL` (Task 2's constant, already defined but unused until now).

- [ ] **Step 7: Update the list table's existing test**

Append to `src/components/generate-bill/runsheet-bill-list-table.test.tsx`:

```typescript
// append inside describe("RunsheetBillListTable", () => { ... })
it("renders a View / Print link to the view route", () => {
  render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);
  const viewLink = screen.getByRole("link", { name: "View / Print" });
  expect(viewLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/view");
});
```

- [ ] **Step 8: Run tests to verify everything passes**

Run: `npx vitest run`
Expected: PASS (full suite)

- [ ] **Step 9: Verify the app builds**

Run: `npx tsc --noEmit`
Expected: no new type errors.

- [ ] **Step 10: Manually verify via the `run` skill**

Start the dev server, open a saved bill's "View / Print" link, confirm the invoice layout appears correctly under the browser's print preview (two-column supplier/recipient blocks, line items, amount-in-words, signature block), click Export Excel and open the downloaded file to confirm the header fields and line items are present, and confirm "View in Statement of Bills" navigates correctly.

- [ ] **Step 11: Commit**

```bash
git add "src/app/(shell)/generate-bill/runsheet-bill/[id]/view/page.tsx" src/components/generate-bill/runsheet-bill-view-actions.tsx src/components/generate-bill/runsheet-bill-view-actions.test.tsx src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx src/lib/constants/runsheet-bill-list.ts
git commit -m "feat: add runsheet bill print/invoice view route with print and Excel export actions"
```

---

### Sub-phase 3B-iv checkpoint (final)

Run the full suite one last time and confirm sign-off criteria:

```bash
npx vitest run
npx tsc --noEmit
npx eslint src/lib/supabase/queries/runsheet-bills.ts src/lib/runsheet-bill/format-runsheet-bill-period.ts src/lib/actions/update-runsheet-bill-payment.ts src/lib/actions/delete-runsheet-bill.ts src/lib/actions/export-runsheet-bill-xlsx.ts src/components/generate-bill/
```

All tests pass, no new lint errors, `tsc`/`next build` clean.

---

## Self-Review Notes

- **Spec coverage:** List view columns (IOCL Bill No., Bill No., Date, Supplier, Site, Period, Total Amount, Payment Status, row actions Edit/View-Print/Delete) — Tasks 1, 3, 6, 8, 11. Payment Prompt triggered from the list's dropdown, cascading to the linked SoB row — Tasks 5-6 (this sub-plan's part of the two-way sync: bill → SoB only, matching the design doc's explicit scope note that full bidirectional sync is Phase 5 sub-plan 5's job). Admin-only delete cascading to the linked SoB row — Tasks 7-8. Print/View layout (top-right bill/date block, two-column supplier-vs-recipient blocks including the GSTIN "(buyer)"/regular GSTIN print-location quirk from spec §5.2, line-items table, totals with amount-in-words, signature block) — Task 10. Print action + raw/unstyled Excel export — Tasks 9, 11. Shortcut link into Statement of Bills — Task 11. The list's own delete is soft-delete, matching this project's soft-delete policy (spec's PIN-gated-but-permanent POC behavior is intentionally not replicated).
- **Type consistency:** `RunsheetBillListRow` (Task 1) is the exact shape `RunsheetBillListTable` (Task 3) renders and what `getActiveRunsheetBills` returns — no separate "display" type invented. `UpdateRunsheetBillPaymentStatus`/`DeleteRunsheetBillResult` follow the exact same shape as their Statement of Bills counterparts. `RunsheetBillRecord`/`RunsheetBillLineItemRow` (consumed from sub-plan 3A, not redefined) are used identically by `exportRunsheetBillXlsx` (Task 9), `RunsheetBillPrintView` (Task 10), and the view route (Task 11) — one canonical type for "a full bill with line items," matching what 3A's edit route already fetches via `getRunsheetBillById`.
- **No placeholders:** every step has real, runnable code and real assertions; the one deliberately-scoped-down decision (print view has no on-screen preview, only `print:block`) is called out explicitly as intentional and consistent with the existing `StatementOfBillsPrintView` convention, not a deferred TODO.
- **DRY:** payment-status option labels (`UPDATE_PAYMENT_CONTROL_PLACEHOLDER`, `UPDATE_PAYMENT_OPTION_*`) are reused from `@/lib/constants/statement-of-bills` rather than duplicated, since they're already generic, cross-bill-type strings — flagged explicitly in Task 6 rather than silently duplicating constants.

## Next step after this plan

Per the roadmap, Phase 5 sub-plan 4 (IOCL Toll Bill) is next, followed by sub-plan 5 (full two-way Payment Prompt sync + delete unification + All Bills/Export All Data tiles) which will generalize the one-directional bill→SoB cascade built here into the full bidirectional matrix.
