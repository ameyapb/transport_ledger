# Runsheet Bill: Admin-only delete (Phase 5, sub-plan 3B-iii) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an Admin soft-delete a Runsheet Bill from the list view, cascading the same soft-delete to its linked Statement of Bills row.

**Architecture:** A new server action `deleteRunsheetBill` mirrors the existing `deleteStatementOfBillRow` action exactly (Admin-only role check, soft-delete via `deleted_at`), then non-fatally cascades the same timestamp to any `statement_of_bills` row linked via `linked_bill_id` — the same lookup key `updateRunsheetBillPayment`'s cascade already uses. A new `RunsheetBillDeleteButton` client component reuses the shared `ConfirmDeleteDialog`, mirroring `DeleteStatementOfBillRowButton`. It's wired into `RunsheetBillListTable`'s Actions column, gated to Admin only, and refreshes the list via the existing `onRowChanged` → `router.refresh()` wiring already present in `RunsheetBillListSection`.

**Tech Stack:** Next.js server actions, Supabase (Postgres) via `createSupabaseServerClient`, Vitest + Testing Library, shadcn/ui `AlertDialog` (via `ConfirmDeleteDialog`), `sonner` toasts.

## Global Constraints

- Soft-delete only (`deleted_at` timestamp) — never a hard delete. Matches CLAUDE.md's delete/soft-delete policy.
- Delete authorization is Admin-only, enforced server-side via `hasRole(profile, [USER_ROLE_ADMIN])` — no PIN prompts anywhere (CLAUDE.md).
- The SoB cascade failure must be logged but non-fatal — the bill's own delete already succeeded, so the overall action still returns `{ success: true }` (mirrors `updateRunsheetBillPayment`'s existing cascade pattern).
- Log every delete with a structured JSON `console.log`/`console.error` entry containing enough context to reconstruct what happened (CLAUDE.md: "Log status-changing actions... with enough context").
- No new dependencies.
- No em dashes, no emojis, in code/commits/docs.

---

### Task 1: `deleteRunsheetBill` server action

**Files:**
- Create: `src/lib/actions/delete-runsheet-bill.ts`
- Test: `src/lib/actions/delete-runsheet-bill.test.ts`
- Modify: `src/lib/constants/runsheet-bill-list.ts` (add three new constants)

**Interfaces:**
- Consumes: `getCurrentProfile` (`@/lib/auth/get-current-profile`), `hasRole` (`@/lib/auth/has-role`), `USER_ROLE_ADMIN` (`@/lib/constants/auth`), `NOT_AUTHORIZED_ERROR` (`@/lib/constants/shipment`), `createSupabaseServerClient` (`@/lib/supabase/server`), `RUNSHEET_BILLS_TABLE` (`@/lib/supabase/queries/runsheet-bills`), `STATEMENT_OF_BILLS_TABLE` (`@/lib/supabase/queries/statement-of-bills`).
- Produces: `deleteRunsheetBill({ id: string }): Promise<DeleteRunsheetBillResult>` where `DeleteRunsheetBillResult = { success: true } | { success: false; error: string }`. Later tasks (the delete button) call this exactly like `deleteStatementOfBillRow` is called today.

- [ ] **Step 1: Add the three new constants to `runsheet-bill-list.ts`**

Append to `src/lib/constants/runsheet-bill-list.ts`:

```ts
export const DELETE_RUNSHEET_BILL_ACTION_LOG_LABEL = "delete_runsheet_bill";
export const DELETE_RUNSHEET_BILL_ERROR_WRITE_FAILED = "Could not delete the bill. Please try again.";
export const DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE = "Bill deleted";
```

- [ ] **Step 2: Write the failing test file**

Create `src/lib/actions/delete-runsheet-bill.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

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

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the bill and cascades to its linked statement_of_bills row for an admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockRunsheetUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockRunsheetEq).toHaveBeenCalledWith("id", "bill-1");

    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    expect(mockSobUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockSobEq).toHaveBeenCalledWith("linked_bill_id", "bill-1");
  });

  it("returns a write-failed error and does not touch statement_of_bills when the bill delete fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the bill. Please try again." });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it("still returns success when the bill delete succeeds but the SoB cascade fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: { message: "cascade boom" } });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: true });
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run src/lib/actions/delete-runsheet-bill.test.ts`
Expected: FAIL with a module-not-found error for `./delete-runsheet-bill`.

- [ ] **Step 4: Write the implementation**

Create `src/lib/actions/delete-runsheet-bill.ts`:

```ts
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

  const { error: billError } = await supabase
    .from(RUNSHEET_BILLS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("id", id);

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

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/lib/actions/delete-runsheet-bill.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/delete-runsheet-bill.ts src/lib/actions/delete-runsheet-bill.test.ts src/lib/constants/runsheet-bill-list.ts
git commit -m "feat: add deleteRunsheetBill action with SoB cascade"
```

---

### Task 2: `RunsheetBillDeleteButton` component

**Files:**
- Create: `src/components/generate-bill/runsheet-bill-delete-button.tsx`
- Test: `src/components/generate-bill/runsheet-bill-delete-button.test.tsx`

**Interfaces:**
- Consumes: `deleteRunsheetBill` (Task 1, `@/lib/actions/delete-runsheet-bill`), `DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE` (Task 1, `@/lib/constants/runsheet-bill-list`), `ConfirmDeleteDialog` (`@/components/shared/confirm-delete-dialog`), `toast` (`sonner`).
- Produces: `RunsheetBillDeleteButton({ billId: string; billLabel: string; onDeleted: () => void })` — a client component. Task 3 renders this inside `RunsheetBillListTable`.

- [ ] **Step 1: Write the failing test file**

Create `src/components/generate-bill/runsheet-bill-delete-button.test.tsx`:

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RunsheetBillDeleteButton } from "./runsheet-bill-delete-button";

const mockDeleteRunsheetBill = vi.fn();
vi.mock("@/lib/actions/delete-runsheet-bill", () => ({
  deleteRunsheetBill: (...args: unknown[]) => mockDeleteRunsheetBill(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillDeleteButton", () => {
  beforeEach(() => {
    mockDeleteRunsheetBill.mockReset();
  });

  it("opens a confirm dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={() => {}} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/delete this\?/i)).toBeInTheDocument();
    expect(mockDeleteRunsheetBill).not.toHaveBeenCalled();
  });

  it("calls deleteRunsheetBill and onDeleted after confirming", async () => {
    const user = userEvent.setup();
    mockDeleteRunsheetBill.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteRunsheetBill).toHaveBeenCalledWith({ id: "bill-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows an error toast and does not call onDeleted when the delete fails", async () => {
    const { toast } = await import("sonner");
    const user = userEvent.setup();
    mockDeleteRunsheetBill.mockResolvedValue({ success: false, error: "nope" });
    const onDeleted = vi.fn();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("nope");
    });
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-delete-button.test.tsx`
Expected: FAIL with a module-not-found error for `./runsheet-bill-delete-button`.

- [ ] **Step 3: Write the implementation**

Create `src/components/generate-bill/runsheet-bill-delete-button.tsx`:

```tsx
"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type RunsheetBillDeleteButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
};

export function RunsheetBillDeleteButton({ billId, billLabel, onDeleted }: RunsheetBillDeleteButtonProps) {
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
        description={`Delete "${billLabel}"? This bill will be soft-deleted.`}
      />
    </>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-delete-button.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-delete-button.tsx src/components/generate-bill/runsheet-bill-delete-button.test.tsx
git commit -m "feat: add RunsheetBillDeleteButton component"
```

---

### Task 3: Wire delete button into `RunsheetBillListTable` (Admin-only)

**Files:**
- Modify: `src/components/generate-bill/runsheet-bill-list-table.tsx`
- Modify: `src/components/generate-bill/runsheet-bill-list-table.test.tsx`

**Interfaces:**
- Consumes: `RunsheetBillDeleteButton` (Task 2, `@/components/generate-bill/runsheet-bill-delete-button`).
- Produces: `RunsheetBillListTable`'s existing props/behavior unchanged except the Actions column now also renders a delete button for Admin. No new exports.

- [ ] **Step 1: Add a failing test for Admin-only delete-button visibility**

In `src/components/generate-bill/runsheet-bill-list-table.test.tsx`, add this test (inside the existing `describe` block, after the payment-control test):

```tsx
  it("shows the delete button only for admin", () => {
    const { rerender } = render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();

    rerender(<RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: FAIL — no delete button rendered yet for admin.

- [ ] **Step 3: Wire the delete button into the table**

In `src/components/generate-bill/runsheet-bill-list-table.tsx`, add the import:

```ts
import { RunsheetBillDeleteButton } from "@/components/generate-bill/runsheet-bill-delete-button";
```

Add a `canDelete` flag alongside the existing `canUpdatePayment` flag:

```ts
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;
```

In the Actions cell, render the delete button before the Edit link:

```tsx
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {canUpdatePayment && (
                        <RunsheetBillUpdatePaymentControl billId={row.id} onUpdated={onRowChanged} />
                      )}
                      {canDelete && (
                        <RunsheetBillDeleteButton
                          billId={row.id}
                          billLabel={row.iocl_bill_number || row.bill_no || "this bill"}
                          onDeleted={onRowChanged}
                        />
                      )}
                      <Link href={`/generate-bill/runsheet-bill/${row.id}/edit`} className="text-sm text-primary hover:underline">
                        {RUNSHEET_BILL_LIST_EDIT_LABEL}
                      </Link>
                    </div>
                  </TableCell>
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/generate-bill/runsheet-bill-list-table.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Run the full test suite**

Run: `npx vitest run`
Expected: All tests pass (no regressions in other files).

- [ ] **Step 6: Run typecheck and lint**

Run: `npx tsc --noEmit` and `npm run lint`
Expected: `tsc` clean; lint has only the same pre-existing errors noted in prior phases (unrelated to this change).

- [ ] **Step 7: Commit**

```bash
git add src/components/generate-bill/runsheet-bill-list-table.tsx src/components/generate-bill/runsheet-bill-list-table.test.tsx
git commit -m "feat: wire admin-only delete button into runsheet bill list"
```

---

### Task 4: Manual live verification and roadmap update

**Files:**
- Modify: `docs/implementation-roadmap.md` (mark sub-phase 3B-iii complete, matching the existing entry style for 3B-i/3B-ii)

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing consumed by later tasks — this is the final task in the plan.

- [ ] **Step 1: Manually verify in the browser (or note deferral)**

Start the dev server (`npm run dev`) and, logged in as Admin, open `/generate-bill/runsheet-bill`, create or pick an existing bill, click its delete button, confirm the dialog, verify the row disappears from the list and (if the bill had a linked Statement of Bills row) that the corresponding SoB row disappears from `/statement-of-bills` too. Also verify a non-admin (User/Other) role never sees the delete button. If browser verification isn't possible in this environment, note that explicitly in the roadmap update instead of claiming it was done.

- [ ] **Step 2: Update the roadmap entry**

In `docs/implementation-roadmap.md`, replace the "Sub-phase 3B-iii" bullet (currently reading "not yet implemented") with a completed-status entry following the exact style of the 3B-ii entry immediately above it — describe what was built, the test count after this plan's tests are added, `tsc`/lint status, and the verification outcome from Step 1.

- [ ] **Step 3: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: update roadmap for Phase 5 sub-plan 3B-iii completion"
```
