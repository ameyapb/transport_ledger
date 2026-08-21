# Phase 5 Sub-plan 2B-i — Statement of Bills Add Row Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let Admin/User roles add a freeform, standalone row to the Statement of Bills table via a "+ Add Row" button and dialog, mirroring the existing Documents "Add row" flow.

**Architecture:** A new server action `addStatementOfBillRow` inserts a row into `statement_of_bills` with `linked_bill_id`/`linked_bill_type` explicitly `null` (making it "manual" by the existing inference rule), role-gated the same way `addDocRow` is. A new client dialog `StatementOfBillsAddRowDialog` renders one labeled input per column from `STATEMENT_OF_BILLS_COLUMNS` (type inferred from `kind`), submits via the action, and on success closes and triggers a refresh. `currentUserRole` is threaded from `EntriesPageClient` down into `StatementOfBillsSection` (a prop it does not currently accept) so the "+ Add Row" button can be gated identically to Entries' "+ New Entry".

**Tech Stack:** Next.js App Router server actions, Supabase JS client, React (client components), shadcn/ui `Dialog`/`Input`/`Label`/`Button`, `sonner` toast, Vitest + Testing Library.

## Global Constraints

- Role-gate insert with `hasRole(profile, [USER_ROLE_ADMIN, USER_ROLE_USER])` — matches the table's existing `insert` RLS policy and `addDocRow`'s precedent (design doc scope decision 5 context; item is about delete but insert scope is stated explicitly in the design's Sub-plan 2B-i section).
- Insert must explicitly set `linked_bill_id: null, linked_bill_type: null` — there is no `is_manual` flag; manual-ness is inferred from `linked_bill_id IS NULL` (design doc scope decision 1 and "Non-goals").
- Structured audit `console.log` on success, matching the exact JSON shape used by `addDocRow`/`deleteShipment` (action label, relevant ids, actorId, timestamp).
- No shipment picker, no bill linkage UI, no inline cell editing on the table itself (explicitly out of scope for 2B-i).
- One input per column, across all 25 `STATEMENT_OF_BILLS_COLUMNS` entries — no curated subset, no preview panel (SoB has no age/expiry status logic to preview, unlike Documents).
- Follow CLAUDE.md: no magic strings (label/log constants live in `src/lib/constants/statement-of-bills.ts`, a new file since none exists yet for non-column SoB constants), DRY, colocated tests for every new module.

---

### Task 1: `addStatementOfBillRow` server action

**Files:**
- Create: `src/lib/constants/statement-of-bills.ts`
- Create: `src/lib/actions/add-statement-of-bill-row.ts`
- Test: `src/lib/actions/add-statement-of-bill-row.test.ts`

**Interfaces:**
- Consumes: `createSupabaseServerClient` (`@/lib/supabase/server`), `getCurrentProfile` (`@/lib/auth/get-current-profile`), `hasRole` (`@/lib/auth/has-role`), `USER_ROLE_ADMIN`/`USER_ROLE_USER` (`@/lib/constants/auth`), `NOT_AUTHORIZED_ERROR` (`@/lib/constants/shipment`), `STATEMENT_OF_BILLS_TABLE` (`@/lib/supabase/queries/statement-of-bills`), `STATEMENT_OF_BILLS_COLUMNS` / `StatementOfBillColumnKey` (`@/lib/constants/statement-of-bills-columns`).
- Produces: `addStatementOfBillRow(values: Record<StatementOfBillColumnKey, string>): Promise<AddStatementOfBillRowResult>` where `AddStatementOfBillRowResult = { success: true; rowId: string } | { success: false; error: string }`. Constants `ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL`, `ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED` in `src/lib/constants/statement-of-bills.ts`.

The insert payload: string values map directly onto `statement_of_bills` columns using each column definition's `field`. Numeric/money-kind columns get `Number(value)` when non-empty else `null`; text/enum-kind columns get the trimmed string or `null` when empty; date-kind columns get the string or `null` when empty. `linked_bill_id` and `linked_bill_type` are always `null`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/actions/add-statement-of-bill-row.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelect }));
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

function blankValues(): Record<StatementOfBillColumnKey, string> {
  return {
    pmt_status: "", bill_no: "", bill_date: "", loading_date: "", lr_runsheet_no: "",
    tanker_no: "", from_location: "", to_location: "", product: "", party_name: "",
    loaded_qty: "", unloaded_qty: "", shortage_qty: "", rate_rs: "", bill_value: "",
    detention_charges: "", advance: "", advance_details: "", tds_amt: "", shortage_amt: "",
    commission_amt: "", amount_diff: "", amt_received: "", payment_status: "", payment_details: "",
  };
}

describe("addStatementOfBillRow", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockSelect.mockClear();
    mockInsert.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("allows an admin to insert a row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: true, rowId: "row-9" });
  });

  it("inserts text, number, and date fields with linked_bill_id/type explicitly null", async () => {
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    await addStatementOfBillRow({
      ...blankValues(),
      bill_no: "IOCL-100",
      bill_date: "2026-01-10",
      tanker_no: "MH-01-AB-1234",
      loaded_qty: "100",
      bill_value: "5000",
    });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        bill_no: "IOCL-100",
        bill_date: "2026-01-10",
        tanker_no: "MH-01-AB-1234",
        loaded_qty: 100,
        bill_value: 5000,
        linked_bill_id: null,
        linked_bill_type: null,
      }),
    );
  });

  it("maps empty strings to null for every column", async () => {
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    await addStatementOfBillRow(blankValues());

    const insertedPayload = mockInsert.mock.calls[0][0];
    expect(insertedPayload.bill_no).toBeNull();
    expect(insertedPayload.loaded_qty).toBeNull();
    expect(insertedPayload.bill_date).toBeNull();
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: false, error: "Could not add the row. Please try again." });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/actions/add-statement-of-bill-row.test.ts`
Expected: FAIL — module `./add-statement-of-bill-row` not found.

- [ ] **Step 3: Write the constants file**

```typescript
// src/lib/constants/statement-of-bills.ts
export const ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL = "add_statement_of_bill_row";
export const ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED = "Could not add the row. Please try again.";

export const ADD_STATEMENT_OF_BILL_ROW_DIALOG_TITLE = "Add row";
export const ADD_STATEMENT_OF_BILL_ROW_DIALOG_SUBMIT_LABEL = "Add row";
export const ADD_STATEMENT_OF_BILL_ROW_DIALOG_CANCEL_LABEL = "Cancel";
export const ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL = "+ Add Row";
export const ADD_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE = "Row added";
```

- [ ] **Step 4: Write the server action**

```typescript
// src/lib/actions/add-statement-of-bill-row.ts
"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

const STATEMENT_OF_BILL_ROW_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddStatementOfBillRowResult = { success: true; rowId: string } | { success: false; error: string };

function toInsertPayload(values: Record<StatementOfBillColumnKey, string>): Record<string, string | number | null> {
  const payload: Record<string, string | number | null> = {
    linked_bill_id: null,
    linked_bill_type: null,
  };

  for (const column of STATEMENT_OF_BILLS_COLUMNS) {
    const rawValue = (values[column.key] ?? "").trim();
    if (rawValue.length === 0) {
      payload[column.field] = null;
      continue;
    }
    payload[column.field] = column.kind === "number" || column.kind === "money" ? Number(rawValue) : rawValue;
  }

  return payload;
}

export async function addStatementOfBillRow(
  values: Record<StatementOfBillColumnKey, string>,
): Promise<AddStatementOfBillRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, STATEMENT_OF_BILL_ROW_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .insert(toInsertPayload(values))
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
      rowId: data.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  revalidatePath("/entries");

  return { success: true, rowId: data.id };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/actions/add-statement-of-bill-row.test.ts`
Expected: PASS (all 5 tests).

- [ ] **Step 6: Commit**

```bash
git add src/lib/constants/statement-of-bills.ts src/lib/actions/add-statement-of-bill-row.ts src/lib/actions/add-statement-of-bill-row.test.ts
git commit -m "feat: add addStatementOfBillRow server action"
```

---

### Task 2: `StatementOfBillsAddRowDialog` component

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bills-add-row-dialog.tsx`
- Test: `src/components/statement-of-bills/statement-of-bills-add-row-dialog.test.tsx`

**Interfaces:**
- Consumes: `addStatementOfBillRow` from Task 1 (`@/lib/actions/add-statement-of-bill-row`), `STATEMENT_OF_BILLS_COLUMNS` / `StatementOfBillColumnKey` (`@/lib/constants/statement-of-bills-columns`), dialog/label/button/input constants from `@/lib/constants/statement-of-bills`, shadcn `Dialog`/`DialogContent`/`DialogFooter`/`DialogHeader`/`DialogTitle` (`@/components/ui/dialog`), `Button` (`@/components/ui/button`), `Input` (`@/components/ui/input`), `Label` (`@/components/ui/label`), `toast` (`sonner`).
- Produces: `StatementOfBillsAddRowDialog({ open, onOpenChange, onRowAdded }: StatementOfBillsAddRowDialogProps)` where `onRowAdded: (rowId: string) => void`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/statement-of-bills/statement-of-bills-add-row-dialog.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { StatementOfBillsAddRowDialog } from "./statement-of-bills-add-row-dialog";

const mockAddStatementOfBillRow = vi.fn();
vi.mock("@/lib/actions/add-statement-of-bill-row", () => ({
  addStatementOfBillRow: (...args: unknown[]) => mockAddStatementOfBillRow(...args),
}));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("StatementOfBillsAddRowDialog", () => {
  beforeEach(() => {
    mockAddStatementOfBillRow.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders one labeled input per Statement of Bills column, typed to match kind", () => {
    render(<StatementOfBillsAddRowDialog open onOpenChange={vi.fn()} onRowAdded={vi.fn()} />);

    expect(screen.getByRole("textbox", { name: "Bill No" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Loaded Qty" })).toBeInTheDocument();
    expect(screen.getByLabelText("Bill Date")).toHaveAttribute("type", "date");
    expect(screen.getByRole("spinbutton", { name: "Bill Value" })).toBeInTheDocument();
  });

  it("does not render any inputs when the dialog is closed", () => {
    render(<StatementOfBillsAddRowDialog open={false} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />);

    expect(screen.queryByRole("textbox", { name: "Bill No" })).not.toBeInTheDocument();
  });

  it("submits the filled values, notifies onRowAdded, and closes the dialog on success", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: true, rowId: "row-9" });
    const onRowAdded = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={onRowAdded} />);

    await user.type(screen.getByRole("textbox", { name: "Bill No" }), "IOCL-100");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockAddStatementOfBillRow).toHaveBeenCalled());
    const submittedValues = mockAddStatementOfBillRow.mock.calls[0][0];
    expect(submittedValues.bill_no).toBe("IOCL-100");
    expect(onRowAdded).toHaveBeenCalledWith("row-9");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an error toast and keeps the dialog open when the add fails", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: false, error: "boom" });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockAddStatementOfBillRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("resets field values after a successful submit closes and the dialog reopens", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: true, rowId: "row-9" });
    const user = userEvent.setup();
    let open = true;
    const onOpenChange = vi.fn((next: boolean) => {
      open = next;
    });
    const { rerender } = render(
      <StatementOfBillsAddRowDialog open={open} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.type(screen.getByRole("textbox", { name: "Bill No" }), "IOCL-100");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));

    rerender(<StatementOfBillsAddRowDialog open={false} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);
    rerender(<StatementOfBillsAddRowDialog open={true} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    expect(screen.getByRole("textbox", { name: "Bill No" })).toHaveValue("");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-add-row-dialog.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Write the component**

```typescript
// src/components/statement-of-bills/statement-of-bills-add-row-dialog.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addStatementOfBillRow } from "@/lib/actions/add-statement-of-bill-row";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import {
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_CANCEL_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_SUBMIT_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_TITLE,
  ADD_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE,
} from "@/lib/constants/statement-of-bills";

type StatementOfBillsAddRowDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(): Record<StatementOfBillColumnKey, string> {
  return Object.fromEntries(STATEMENT_OF_BILLS_COLUMNS.map((column) => [column.key, ""])) as Record<
    StatementOfBillColumnKey,
    string
  >;
}

function inputTypeForColumnKind(kind: (typeof STATEMENT_OF_BILLS_COLUMNS)[number]["kind"]): string {
  if (kind === "number" || kind === "money") return "number";
  if (kind === "date") return "date";
  return "text";
}

export function StatementOfBillsAddRowDialog({ open, onOpenChange, onRowAdded }: StatementOfBillsAddRowDialogProps) {
  const [values, setValues] = useState<Record<StatementOfBillColumnKey, string>>(buildEmptyValues);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setValues(buildEmptyValues());
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addStatementOfBillRow(values);
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE);
    onRowAdded(result.rowId);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{ADD_STATEMENT_OF_BILL_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 py-2">
          {STATEMENT_OF_BILLS_COLUMNS.map((column) => (
            <div key={column.key} className="flex flex-col gap-1.5">
              <Label htmlFor={`add-statement-of-bill-row-${column.key}`}>{column.label}</Label>
              <Input
                id={`add-statement-of-bill-row-${column.key}`}
                aria-label={column.label}
                type={inputTypeForColumnKind(column.kind)}
                value={values[column.key]}
                onChange={(event) => setValues((current) => ({ ...current, [column.key]: event.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {ADD_STATEMENT_OF_BILL_ROW_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {ADD_STATEMENT_OF_BILL_ROW_DIALOG_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-add-row-dialog.test.tsx`
Expected: PASS (all 6 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-add-row-dialog.tsx src/components/statement-of-bills/statement-of-bills-add-row-dialog.test.tsx
git commit -m "feat: add StatementOfBillsAddRowDialog component"
```

---

### Task 3: Thread `currentUserRole` into `StatementOfBillsSection` and wire the "+ Add Row" button

**Files:**
- Modify: `src/components/statement-of-bills/statement-of-bills-section.tsx`
- Modify: `src/components/statement-of-bills/statement-of-bills-section.test.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`

**Interfaces:**
- Consumes: `StatementOfBillsAddRowDialog` from Task 2, `UserRole`/`USER_ROLE_ADMIN`/`USER_ROLE_USER` (`@/lib/constants/auth`), `ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL` (`@/lib/constants/statement-of-bills`).
- Produces: `StatementOfBillsSection({ rows, currentUserRole }: StatementOfBillsSectionProps)` — `currentUserRole: UserRole | null`. `EntriesPageClient` passes its existing `currentUserRole` prop straight through.

`StatementOfBillsSection` owns its own `addRowDialogOpen` state (consistent with 2A's pattern of the section owning local UI state for its dialogs/popovers) and calls `router.refresh()` is **not** available inside this component today (it's a client component with no router import) — instead, on success it appends the pattern used elsewhere: since `rows` is a prop from the server-rendered parent, the simplest correct approach consistent with `EntriesPageClient`'s existing `handleDelete`/`onSaved` pattern (both call `router.refresh()`) is to lift the refresh call to `EntriesPageClient` via a new `onRowAdded` callback prop that defaults to a no-op-safe `router.refresh()`.

- [ ] **Step 1: Write the failing test (extend existing section test file)**

Add to `src/components/statement-of-bills/statement-of-bills-section.test.tsx`, after the existing `buildRow` helper and within the `describe` block:

```typescript
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";
```

(add this import at the top alongside the existing imports)

```typescript
  it("shows the Add Row button for admin and user roles, hides it for other", () => {
    const { rerender } = render(
      <StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_ADMIN} />,
    );
    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();

    rerender(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_OTHER} />);
    expect(screen.queryByRole("button", { name: /add row/i })).not.toBeInTheDocument();
  });

  it("opens the add row dialog when Add Row is clicked", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_ADMIN} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
```

Also add `import userEvent from "@testing-library/user-event";` at the top of the file, and pass `currentUserRole={null}` to the pre-existing "renders rows from the table" test's `<StatementOfBillsSection>` call (it currently omits the prop) to keep it valid under the new required prop — set the prop type as optional (`currentUserRole?: UserRole | null`) with a default so this remains backward compatible; but since callers should always pass it, mark it required and update the existing test call directly:

```typescript
      <StatementOfBillsSection
        rows={[
          buildRow({ id: "a", party_name: "Acme Traders" }),
          buildRow({ id: "b", party_name: "Beta Logistics" }),
        ]}
        currentUserRole={null}
      />
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: FAIL — `currentUserRole` prop not recognized / Add Row button not found.

- [ ] **Step 3: Update `statement-of-bills-section.tsx`**

```typescript
"use client";

import { useMemo, useState } from "react";
import { StatementOfBillsToolbar, STATEMENT_OF_BILLS_STATUS_FILTER_ALL, type StatementOfBillsStatusFilterValue } from "./statement-of-bills-toolbar";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { StatementOfBillsAddRowDialog } from "./statement-of-bills-add-row-dialog";
import { Button } from "@/components/ui/button";
import { filterStatementOfBills } from "@/lib/statement-of-bills/filter-statement-of-bills";
import { DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL } from "@/lib/constants/statement-of-bills";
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

  const canAddRow = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;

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
        {canAddRow && (
          <Button onClick={() => setAddRowDialogOpen(true)}>{ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL}</Button>
        )}
      </div>

      <StatementOfBillsTable rows={filteredRows} visibleColumnKeys={visibleColumnKeys} />

      <StatementOfBillsAddRowDialog
        open={addRowDialogOpen}
        onOpenChange={setAddRowDialogOpen}
        onRowAdded={() => onRowAdded?.()}
      />
    </div>
  );
}
```

- [ ] **Step 4: Wire `currentUserRole` and refresh-on-add from `entries-page-client.tsx`**

In `src/app/(shell)/entries/entries-page-client.tsx`, replace the existing render call:

```typescript
        <StatementOfBillsSection rows={statementOfBillRows} />
```

with:

```typescript
        <StatementOfBillsSection
          rows={statementOfBillRows}
          currentUserRole={currentUserRole}
          onRowAdded={() => router.refresh()}
        />
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: PASS. `entries-page-client.test.tsx` already passes `currentUserRole={USER_ROLE_ADMIN}` and `statementOfBillRows={[]}` to every `EntriesPageClient` render and does not mock `StatementOfBillsSection`, so no changes are needed there — just include it in the full-suite run in Step 6 to confirm nothing regressed.

- [ ] **Step 6: Run the full test suite and typecheck**

Run: `npx vitest run` and `npx tsc --noEmit`
Expected: All tests pass, no type errors.

- [ ] **Step 7: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-section.tsx src/components/statement-of-bills/statement-of-bills-section.test.tsx src/app/\(shell\)/entries/entries-page-client.tsx
git commit -m "feat: wire Add Row button into Statement of Bills section"
```

---

## Manual verification (after all tasks)

Per CLAUDE.md, UI changes must be exercised in a real browser before considering the phase done:

1. Start the dev server, log in as a User or Admin role, navigate to Entries -> Statement of Bills sub-tab.
2. Confirm "+ Add Row" is visible; log in as a role with no write access (or check role gating in code) and confirm it's hidden.
3. Click "+ Add Row", fill in a few fields (Bill No, Bill Date, Tanker No, Bill Value), submit.
4. Confirm a success toast appears, the dialog closes, and the new row appears in the table with the entered values and blank/dash for everything else.
5. Confirm the new row has no linked bill (no crash/blank rendering in any bill-linkage-dependent UI, since none exists yet in 2B).
