# Document Column & Partition Delete Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the gap where Documents partitions and columns can be added but never removed, by adding admin-only soft-delete for both, mirroring the existing `deleteDocRow` action and `DeleteDocRowButton` UI pattern exactly.

**Architecture:** Two new server actions (`deleteDocColumn`, `deleteDocPartition`), each a straight `update({ deleted_at })` against a table that already has the column and is already filtered by every read query (`getDocPartitionsWithData`, `isDocColumnKeyTaken`) — zero migration work. Two new UI affordances: a per-column trash icon in the `documents-table.tsx` header row (mirroring `DeleteDocRowButton`), and a per-partition trash icon on each rail `TabsTrigger` in `documents-page-client.tsx`. Both reuse the existing generic `ConfirmDeleteDialog`.

**Tech Stack:** Next.js App Router server actions, Supabase (Postgres, soft-delete via `deleted_at timestamptz`), React Server + Client Components, Vitest + React Testing Library, `sonner` toasts, shadcn/ui `AlertDialog` (via `ConfirmDeleteDialog`), Lucide `Trash2` icon.

## Global Constraints

- No migration needed: `doc_columns.deleted_at` and `doc_partitions.deleted_at` already exist (`supabase/migrations/0001_phase1_shipments_and_config.sql:214-241`), and every read query already filters `.is("deleted_at", null)`. Do not add a new migration file for this plan (CLAUDE.md: single master migration file, edited in place only for actual schema changes — this plan has none).
- Soft delete only, never a hard `.delete()` — matches `deleteDocRow` (`src/lib/actions/delete-doc-row.ts:25`) and every other delete action in the app (CLAUDE.md Delete/soft-delete policy).
- Admin-only (`USER_ROLE_ADMIN`), not `[ADMIN, USER]` like the add-actions. This matches the one consistent pattern across every existing delete action in the app (`deleteDocRow`, `deleteShipment`, config-list deletes) even though add-actions allow both roles — delete is always stricter.
- No cascade writes: cell values live in `doc_rows.values` (jsonb keyed by column `key` string), not a `column_id` foreign key. Soft-deleting a column does not touch `doc_rows` at all — the orphaned key is simply never rendered again, because `getDocPartitionsWithData` only returns non-deleted columns to iterate over. Do not add any cleanup of `doc_rows.values` in this plan; it is out of scope and unnecessary (matches CLAUDE.md's "don't design for hypothetical future requirements").
- Partition delete does not cascade to its columns or rows at the database level either, for the same reason: once a partition is excluded by `getDocPartitionsWithData`'s `.is("deleted_at", null)` filter on `doc_partitions`, its child columns/rows are never joined against it and become simply unreachable through the UI. They are not separately soft-deleted. This mirrors the existing pattern (row delete doesn't touch anything else) and avoids inventing new cascade semantics CLAUDE.md flags as needing explicit confirmation — confirmed acceptable for this plan since there is no FK enforcing consistency either way.
- Every literal that carries meaning (error strings, log labels, table names) lives in `src/lib/constants/documents.ts`, matching every existing action in that file. No magic strings inline in action files.
- Every new module gets a colocated test in the same change; run the full suite before considering any task done.
- No new npm dependencies — `Trash2` (lucide-react) and `ConfirmDeleteDialog` already exist and are already used for row delete.
- Log every delete with the same structured JSON shape as `deleteDocRow` (`action`, entity id, `actorId`, `timestamp`).
- Zero border-radius / dark-mode-only / existing type-scale conventions from `src/app/globals.css` apply to any new UI (no rounded corners, no new arbitrary text sizes — reuse `text-[11px]`/`size-3.5`/`size-6` etc. already used by `DeleteDocRowButton`).

---

## File Structure

- `src/lib/constants/documents.ts` (edit) — add `DELETE_DOC_COLUMN_*` and `DELETE_DOC_PARTITION_*` constants, following the existing `DELETE_DOC_ROW_*` naming shape exactly.
- `src/lib/actions/delete-doc-column.ts` (new) — `deleteDocColumn({ columnId })` server action.
- `src/lib/actions/delete-doc-column.test.ts` (new) — unit tests, mirroring `delete-doc-row.test.ts`.
- `src/lib/actions/delete-doc-partition.ts` (new) — `deleteDocPartition({ partitionId })` server action.
- `src/lib/actions/delete-doc-partition.test.ts` (new) — unit tests, mirroring `delete-doc-row.test.ts`.
- `src/components/documents/delete-doc-column-button.tsx` (new) — client component, mirrors `delete-doc-row-button.tsx`.
- `src/components/documents/delete-doc-column-button.test.tsx` (new) — component tests.
- `src/components/documents/delete-doc-partition-button.tsx` (new) — client component, same shape.
- `src/components/documents/delete-doc-partition-button.test.tsx` (new) — component tests.
- `src/components/documents/documents-table.tsx` (edit) — render `DeleteDocColumnButton` in each `TableHead`, admin-only.
- `src/components/documents/documents-table.test.tsx` (edit) — extend with column-delete-button coverage.
- `src/components/documents/documents-page-client.tsx` (edit) — render `DeleteDocPartitionButton` on each rail `TabsTrigger`, admin-only; handle active-tab reassignment when the active partition is deleted.
- `src/components/documents/documents-page-client.test.tsx` (edit) — extend with partition-delete-button coverage and active-tab-reassignment coverage.

## Task Right-Sizing

Four tasks, each independently testable and shippable:
1. `deleteDocColumn` action (pure backend, no UI dependency).
2. `deleteDocColumn` UI wiring (depends on Task 1's exact function signature).
3. `deleteDocPartition` action (pure backend, independent of Tasks 1-2).
4. `deleteDocPartition` UI wiring, including the active-tab-reassignment edge case (depends on Task 3).

This is a natural checkpoint split per CLAUDE.md's phase-sizing rule: column and partition delete are the same mechanical pattern applied twice, but partition delete has one genuine extra piece of client-state logic (reassigning the active tab), which is exactly the kind of "look likely to run long" signal that should live in its own task rather than being bundled into Task 2.

---

### Task 1: `deleteDocColumn` server action

**Files:**
- Modify: `src/lib/constants/documents.ts`
- Create: `src/lib/actions/delete-doc-column.ts`
- Test: `src/lib/actions/delete-doc-column.test.ts`

**Interfaces:**
- Consumes: `getCurrentProfile()` from `src/lib/auth/get-current-profile.ts`; `hasRole(profile, roles)` from `src/lib/auth/has-role.ts`; `USER_ROLE_ADMIN` from `src/lib/constants/auth.ts`; `NOT_AUTHORIZED_ERROR` from `src/lib/constants/shipment.ts`; `createSupabaseServerClient()` from `src/lib/supabase/server.ts`; `DOC_COLUMNS_TABLE` from `src/lib/constants/documents.ts`.
- Produces: `deleteDocColumn({ columnId: string }): Promise<DeleteDocColumnResult>` where `DeleteDocColumnResult = { success: true } | { success: false; error: string }`, exported from `src/lib/actions/delete-doc-column.ts`. Task 2 imports this exact name and return shape.

- [ ] **Step 1: Add the constants**

Edit `src/lib/constants/documents.ts` — add after the existing `DELETE_DOC_ROW_*` lines at the end of the file:

```typescript
export const DELETE_DOC_COLUMN_ERROR_WRITE_FAILED = "Could not delete the column. Please try again.";
export const DELETE_DOC_COLUMN_ACTION_LOG_LABEL = "delete_doc_column";
```

- [ ] **Step 2: Write the failing tests**

Create `src/lib/actions/delete-doc-column.test.ts`:

```typescript
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteDocColumn", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
  });

  it("rejects a 'user' role (non-admin) without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteDocColumn } = await import("./delete-doc-column");

    const result = await deleteDocColumn({ columnId: "col-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the column for an admin", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteDocColumn } = await import("./delete-doc-column");

    const result = await deleteDocColumn({ columnId: "col-1" });

    expect(mockFrom).toHaveBeenCalledWith("doc_columns");
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockEq).toHaveBeenCalledWith("id", "col-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteDocColumn } = await import("./delete-doc-column");

    const result = await deleteDocColumn({ columnId: "col-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the column. Please try again." });
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/delete-doc-column.test.ts`
Expected: FAIL — `delete-doc-column.ts` does not exist.

- [ ] **Step 4: Write the implementation**

Create `src/lib/actions/delete-doc-column.ts`:

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_DOC_COLUMN_ACTION_LOG_LABEL,
  DELETE_DOC_COLUMN_ERROR_WRITE_FAILED,
  DOC_COLUMNS_TABLE,
} from "@/lib/constants/documents";

export type DeleteDocColumnResult = { success: true } | { success: false; error: string };

export async function deleteDocColumn({ columnId }: { columnId: string }): Promise<DeleteDocColumnResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(DOC_COLUMNS_TABLE).update({ deleted_at: deletedAt }).eq("id", columnId);

  if (error) {
    return { success: false, error: DELETE_DOC_COLUMN_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_DOC_COLUMN_ACTION_LOG_LABEL,
      columnId,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/lib/actions/delete-doc-column.test.ts`
Expected: PASS (all 3 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/constants/documents.ts src/lib/actions/delete-doc-column.ts src/lib/actions/delete-doc-column.test.ts
git commit -m "feat: add deleteDocColumn server action"
```

---

### Task 2: Column-delete UI wiring

**Files:**
- Create: `src/components/documents/delete-doc-column-button.tsx`
- Test: `src/components/documents/delete-doc-column-button.test.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`

**Interfaces:**
- Consumes: `deleteDocColumn({ columnId }): Promise<DeleteDocColumnResult>` from Task 1 (`src/lib/actions/delete-doc-column.ts`); `ConfirmDeleteDialog` from `src/components/shared/confirm-delete-dialog.tsx` (props: `open`, `onOpenChange`, `onConfirm`, `description`); `DocColumn` type from `src/lib/supabase/queries/documents.ts` (`{ id, key, label, type, sortOrder }`).
- Produces: `DeleteDocColumnButton({ columnId: string; columnLabel: string })` exported from `src/components/documents/delete-doc-column-button.tsx`. `documents-table.tsx`'s `isAdmin` prop (already exists) now also gates this button per-column-header.

- [ ] **Step 1: Write the failing component tests**

Create `src/components/documents/delete-doc-column-button.test.tsx`:

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocColumnButton } from "./delete-doc-column-button";

const mockDeleteDocColumn = vi.fn();
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: (...args: unknown[]) => mockDeleteDocColumn(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => mockToastError(...args), success: (...args: unknown[]) => mockToastSuccess(...args) } }));

describe("DeleteDocColumnButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a confirmation dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));

    expect(screen.getByText(/delete "expiry date"/i)).toBeInTheDocument();
    expect(mockDeleteDocColumn).not.toHaveBeenCalled();
  });

  it("calls deleteDocColumn and refreshes on confirm", async () => {
    mockDeleteDocColumn.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocColumn).toHaveBeenCalledWith({ columnId: "col-1" }));
    expect(mockToastSuccess).toHaveBeenCalledWith("Column deleted");
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when the action fails", async () => {
    mockDeleteDocColumn.mockResolvedValue({ success: false, error: "Could not delete the column. Please try again." });
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not delete the column. Please try again."));
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/delete-doc-column-button.test.tsx`
Expected: FAIL — `delete-doc-column-button.tsx` does not exist.

- [ ] **Step 3: Write the component**

Create `src/components/documents/delete-doc-column-button.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";

const DELETE_DOC_COLUMN_SUCCESS_MESSAGE = "Column deleted";

type DeleteDocColumnButtonProps = {
  columnId: string;
  columnLabel: string;
};

export function DeleteDocColumnButton({ columnId, columnLabel }: DeleteDocColumnButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocColumn({ columnId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_COLUMN_SUCCESS_MESSAGE);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${columnLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-5 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${columnLabel}"? This column will be soft-deleted; existing cell values in this column are kept but hidden.`}
      />
    </>
  );
}
```

The description text is deliberately more specific than `DeleteDocRowButton`'s ("This row will be soft-deleted") because a column delete has a non-obvious consequence a row delete doesn't: the cell data isn't wiped, just no longer shown. Admins deleting a column by mistake should know their data isn't gone.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/delete-doc-column-button.test.tsx`
Expected: PASS (all 3 tests)

- [ ] **Step 5: Wire the button into the table header**

Read `src/components/documents/documents-table.tsx` in full to confirm current line numbers (should match what's shown below unless a prior session's commit shifted it).

Add the import:

```typescript
import { DeleteDocColumnButton } from "./delete-doc-column-button";
```

Replace the `TableHead` rendering inside `partition.columns.map` (currently lines 59-66):

```tsx
              {partition.columns.map((column) => (
                <TableHead
                  key={column.id}
                  className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{column.label}</span>
                    {isAdmin && <DeleteDocColumnButton columnId={column.id} columnLabel={column.label} />}
                  </div>
                </TableHead>
              ))}
```

This does not need a new "Actions" header column: the delete button sits inside each column's own header cell, unlike row delete which needs a dedicated trailing column since a row has no natural per-row header cell to live in.

- [ ] **Step 6: Add table-level tests for the column-delete button**

Read `src/components/documents/documents-table.test.tsx` in full (shown above in this plan's research; re-read the live file in case it changed). Add a mock for the new action alongside the existing action mocks (after the existing `vi.mock("@/lib/actions/delete-doc-row", ...)` line):

```typescript
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: vi.fn().mockResolvedValue({ success: true }),
}));
```

Add two new test cases at the end of the `describe("DocumentsTable", ...)` block:

```tsx
  it("renders a delete-column button per column header when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.getAllByRole("button", { name: /^delete (sr|name|expiry date)$/i })).toHaveLength(
      dscPartition.columns.length,
    );
  });

  it("does not render delete-column buttons when isAdmin is false", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /^delete (sr|name|expiry date)$/i })).not.toBeInTheDocument();
  });
```

- [ ] **Step 7: Run the full `documents-table` test file**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: PASS (all tests, existing + new).

- [ ] **Step 8: Full-suite check and commit**

Run: `npx tsc --noEmit` — expect no new errors.
Run the full test suite (`npx vitest run`) — expect all pass.
Run: `npm run lint` — expect only the pre-existing `react-hooks/set-state-in-effect` errors already present before this change (see prior Phase 4 sub-plan status notes for the known baseline).
Visually spot-check: log in as `admin@transportledger.test` / `Admin@123`, open `/documents`, confirm each column header shows a small trash icon that opens a confirm dialog and, on confirm, removes that column from view without touching other columns' data. Log in as `user@transportledger.test` / `User@123` and confirm no delete icon appears anywhere (add-row/add-column controls should still be visible, since those stay `[ADMIN, USER]`).

```bash
git add src/components/documents/delete-doc-column-button.tsx src/components/documents/delete-doc-column-button.test.tsx src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: add per-column delete button to Documents table headers"
```

---

### Task 3: `deleteDocPartition` server action

**Files:**
- Modify: `src/lib/constants/documents.ts`
- Create: `src/lib/actions/delete-doc-partition.ts`
- Test: `src/lib/actions/delete-doc-partition.test.ts`

**Interfaces:**
- Consumes: same as Task 1, plus `DOC_PARTITIONS_TABLE` from `src/lib/constants/documents.ts`.
- Produces: `deleteDocPartition({ partitionId: string }): Promise<DeleteDocPartitionResult>` where `DeleteDocPartitionResult = { success: true } | { success: false; error: string }`, exported from `src/lib/actions/delete-doc-partition.ts`. Task 4 imports this exact name and return shape.

- [ ] **Step 1: Add the constants**

Edit `src/lib/constants/documents.ts` — add after the `DELETE_DOC_COLUMN_*` lines added in Task 1:

```typescript
export const DELETE_DOC_PARTITION_ERROR_WRITE_FAILED = "Could not delete the partition. Please try again.";
export const DELETE_DOC_PARTITION_ACTION_LOG_LABEL = "delete_doc_partition";
```

- [ ] **Step 2: Write the failing tests**

Create `src/lib/actions/delete-doc-partition.test.ts`:

```typescript
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteDocPartition", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
  });

  it("rejects a 'user' role (non-admin) without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteDocPartition } = await import("./delete-doc-partition");

    const result = await deleteDocPartition({ partitionId: "p-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the partition for an admin", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteDocPartition } = await import("./delete-doc-partition");

    const result = await deleteDocPartition({ partitionId: "p-1" });

    expect(mockFrom).toHaveBeenCalledWith("doc_partitions");
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockEq).toHaveBeenCalledWith("id", "p-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteDocPartition } = await import("./delete-doc-partition");

    const result = await deleteDocPartition({ partitionId: "p-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the partition. Please try again." });
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/delete-doc-partition.test.ts`
Expected: FAIL — `delete-doc-partition.ts` does not exist.

- [ ] **Step 4: Write the implementation**

Create `src/lib/actions/delete-doc-partition.ts`:

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_DOC_PARTITION_ACTION_LOG_LABEL,
  DELETE_DOC_PARTITION_ERROR_WRITE_FAILED,
  DOC_PARTITIONS_TABLE,
} from "@/lib/constants/documents";

export type DeleteDocPartitionResult = { success: true } | { success: false; error: string };

export async function deleteDocPartition({ partitionId }: { partitionId: string }): Promise<DeleteDocPartitionResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(DOC_PARTITIONS_TABLE).update({ deleted_at: deletedAt }).eq("id", partitionId);

  if (error) {
    return { success: false, error: DELETE_DOC_PARTITION_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_DOC_PARTITION_ACTION_LOG_LABEL,
      partitionId,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/lib/actions/delete-doc-partition.test.ts`
Expected: PASS (all 3 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/constants/documents.ts src/lib/actions/delete-doc-partition.ts src/lib/actions/delete-doc-partition.test.ts
git commit -m "feat: add deleteDocPartition server action"
```

---

### Task 4: Partition-delete UI wiring (rail button + active-tab reassignment)

**Files:**
- Create: `src/components/documents/delete-doc-partition-button.tsx`
- Test: `src/components/documents/delete-doc-partition-button.test.tsx`
- Modify: `src/components/documents/documents-page-client.tsx`
- Modify: `src/components/documents/documents-page-client.test.tsx`

**Interfaces:**
- Consumes: `deleteDocPartition({ partitionId }): Promise<DeleteDocPartitionResult>` from Task 3; `ConfirmDeleteDialog` from `src/components/shared/confirm-delete-dialog.tsx`.
- Produces: `DeleteDocPartitionButton({ partitionId: string; partitionLabel: string; onDeleted: () => void })` exported from `src/components/documents/delete-doc-partition-button.tsx`. The `onDeleted` callback lets `documents-page-client.tsx` reassign `activePartitionId` synchronously in the same interaction, mirroring how `AddDocPartitionControl`'s existing `onCreated` callback already works (`documents-page-client.tsx:26-29`).

**Design note on the active-tab edge case:** if the admin deletes the partition they're currently viewing, `activePartitionId` would otherwise keep pointing at a partition no longer in the `partitions` array after `router.refresh()` re-fetches server data, leaving the `Tabs` component with no matching `TabsTrigger`/`TabsContent` pair (blank content area). The fix: `DeleteDocPartitionButton` takes an `onDeleted` callback fired only on successful delete, and `DocumentsPageClient` uses it to move `activePartitionId` to the first remaining partition *other than* the one just deleted, before `router.refresh()` completes. This exactly mirrors the existing `handlePartitionCreated` pattern already in the file (`documents-page-client.tsx:26-29`) — same shape, opposite direction.

- [ ] **Step 1: Write the failing component tests**

Create `src/components/documents/delete-doc-partition-button.test.tsx`:

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocPartitionButton } from "./delete-doc-partition-button";

const mockDeleteDocPartition = vi.fn();
vi.mock("@/lib/actions/delete-doc-partition", () => ({
  deleteDocPartition: (...args: unknown[]) => mockDeleteDocPartition(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => mockToastError(...args), success: (...args: unknown[]) => mockToastSuccess(...args) } }));

describe("DeleteDocPartitionButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a confirmation dialog before deleting", async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));

    expect(screen.getByText(/delete "dsc"/i)).toBeInTheDocument();
    expect(mockDeleteDocPartition).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("calls deleteDocPartition, fires onDeleted, and refreshes on confirm", async () => {
    mockDeleteDocPartition.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocPartition).toHaveBeenCalledWith({ partitionId: "p-1" }));
    expect(mockToastSuccess).toHaveBeenCalledWith("Partition deleted");
    expect(onDeleted).toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows an error toast, does not call onDeleted, and does not refresh when the action fails", async () => {
    mockDeleteDocPartition.mockResolvedValue({ success: false, error: "Could not delete the partition. Please try again." });
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not delete the partition. Please try again."));
    expect(onDeleted).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/delete-doc-partition-button.test.tsx`
Expected: FAIL — `delete-doc-partition-button.tsx` does not exist.

- [ ] **Step 3: Write the component**

Create `src/components/documents/delete-doc-partition-button.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";

const DELETE_DOC_PARTITION_SUCCESS_MESSAGE = "Partition deleted";

type DeleteDocPartitionButtonProps = {
  partitionId: string;
  partitionLabel: string;
  onDeleted: () => void;
};

export function DeleteDocPartitionButton({ partitionId, partitionLabel, onDeleted }: DeleteDocPartitionButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocPartition({ partitionId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_PARTITION_SUCCESS_MESSAGE);
    onDeleted();
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${partitionLabel}`}
        onClick={(event) => {
          event.stopPropagation();
          setIsDialogOpen(true);
        }}
        className="flex size-5 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${partitionLabel}"? This partition and its columns/rows will be hidden; existing data is kept but no longer shown anywhere in Documents.`}
      />
    </>
  );
}
```

`event.stopPropagation()` on the trigger button's click is required because this button will be nested inside a `TabsTrigger` (Task 4 Step 5): without it, clicking the trash icon would also fire the tab's own `onClick`/selection behavior via event bubbling, switching to that partition's tab right before it gets deleted.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/delete-doc-partition-button.test.tsx`
Expected: PASS (all 3 tests)

- [ ] **Step 5: Wire the button into the partition rail and handle active-tab reassignment**

Read `src/components/documents/documents-page-client.tsx` in full to confirm current line numbers.

Add the import:

```typescript
import { DeleteDocPartitionButton } from "./delete-doc-partition-button";
```

Add a handler function alongside the existing `handlePartitionCreated` (currently lines 26-29):

```typescript
  function handlePartitionDeleted(deletedPartitionId: string) {
    const remainingPartitions = partitions.filter((partition) => partition.id !== deletedPartitionId);
    if (activePartitionId === deletedPartitionId) {
      setActivePartitionId(remainingPartitions[0]?.id ?? "");
    }
  }
```

Update the `TabsTrigger` rendering (currently lines 46-78) to add the delete button next to the row-count pill, gated on `isAdmin` (this component already receives `isAdmin` as a prop, currently only forwarded to `DocumentsTable` at line 94):

```tsx
              <TabsTrigger
                key={partition.id}
                value={partition.id}
                className={cn(
                  "h-auto flex-col items-stretch gap-1 rounded-none border-0 border-l-2 border-l-transparent px-4.5 py-2.5 text-[13px] font-medium text-muted-foreground shadow-none",
                  "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
                  "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate">{partition.name}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground",
                        activePartitionId === partition.id && "bg-primary/15 text-primary",
                      )}
                    >
                      {partition.rows.length}
                    </span>
                    {isAdmin && (
                      <DeleteDocPartitionButton
                        partitionId={partition.id}
                        partitionLabel={partition.name}
                        onDeleted={() => handlePartitionDeleted(partition.id)}
                      />
                    )}
                  </div>
                </div>
                {(partitionCounts.expiredCount > 0 || partitionCounts.warningCount > 0) && (
                  <div className="flex w-full gap-2 font-mono text-[10.5px]">
                    {partitionCounts.expiredCount > 0 && (
                      <span className="text-destructive">{partitionCounts.expiredCount} expired</span>
                    )}
                    {partitionCounts.warningCount > 0 && (
                      <span className="text-warning">{partitionCounts.warningCount} warning</span>
                    )}
                  </div>
                )}
              </TabsTrigger>
```

- [ ] **Step 6: Add page-client tests for partition delete and active-tab reassignment**

Read `src/components/documents/documents-page-client.test.tsx` in full (shown above in this plan's research; re-read the live file in case it changed). Add a mock for the new action alongside the existing action mocks:

```typescript
vi.mock("@/lib/actions/delete-doc-partition", () => ({
  deleteDocPartition: vi.fn().mockResolvedValue({ success: true }),
}));
```

Add three new test cases at the end of the `describe("DocumentsPageClient", ...)` block:

```tsx
  it("renders a delete-partition button per rail item when isAdmin is true", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    expect(screen.getByRole("button", { name: /delete vehicle documents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete dsc/i })).toBeInTheDocument();
  });

  it("does not render delete-partition buttons when isAdmin is false", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /delete vehicle documents/i })).not.toBeInTheDocument();
  });

  it("reassigns the active tab to the first remaining partition after deleting the currently active one", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    // "Vehicle Documents" (partitions[0]) is active by default (see "defaults to showing the first partition's table").
    await user.click(screen.getByRole("button", { name: /delete vehicle documents/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    expect(await screen.findByDisplayValue("Director A")).toBeInTheDocument();
  });
```

- [ ] **Step 7: Run the full `documents-page-client` test file**

Run: `npx vitest run src/components/documents/documents-page-client.test.tsx`
Expected: PASS (all tests, existing + new).

- [ ] **Step 8: Full-suite check and commit**

Run: `npx tsc --noEmit` — expect no new errors.
Run the full test suite (`npx vitest run`) — expect all pass.
Run: `npm run lint` — expect only the pre-existing baseline errors.
Visually spot-check: log in as `admin@transportledger.test` / `Admin@123`, open `/documents`, confirm each partition rail item shows a trash icon next to its row-count pill; deleting the currently active partition switches the view to the next remaining partition without a blank screen; deleting a non-active partition leaves the current view untouched. Log in as `user@transportledger.test` / `User@123` and confirm no partition delete icon appears.

```bash
git add src/components/documents/delete-doc-partition-button.tsx src/components/documents/delete-doc-partition-button.test.tsx src/components/documents/documents-page-client.tsx src/components/documents/documents-page-client.test.tsx
git commit -m "feat: add per-partition delete button with active-tab reassignment"
```

---

## Post-plan follow-ups (explicitly deferred, not silently dropped)

- **Restore/trash for columns and partitions**: no restore mechanism exists anywhere in the app yet for any entity (`/trash` is a stub page, "Coming in Phase 6"). This plan does not add one, matching how row-delete shipped without restore. When Phase 6 (Trash) is built, it should surface deleted partitions/columns/rows together, not just rows.
- **Orphaned `doc_rows.values` keys**: soft-deleting a column leaves its key sitting inertly inside every row's `values` jsonb blob. If a column is later re-added with the same slugified key, old rows would suddenly show stale data under the new column. Not a bug introduced by this plan (the same risk already exists implicitly), but worth a follow-up decision once restore is built: either wipe the key on delete, or keep it and rely on `deleted_at` filtering being permanent (no restore) to make this moot.
- **Delete confirmation copy for partitions with many rows**: the dialog description is generic regardless of how much data a partition holds. A future polish pass could show the row count in the confirmation text (e.g. "This partition has 43 rows...") for extra guardrail against accidental large deletes.
