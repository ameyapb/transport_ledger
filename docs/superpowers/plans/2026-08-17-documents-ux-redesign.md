# Documents Tab UX Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the Documents tab's core UX problem — every cell is an always-on live input with no read state, "+ Add Row" splices a blank row into live data, and wide partitions lose row identity on horizontal scroll — per `docs/superpowers/specs/2026-08-17-documents-ux-redesign-design.md`.

**Architecture:** Three independent phases matching the spec's three sections, built in the spec's recommended order (smallest/most isolated first): (1) Add Row becomes a dialog form instead of an inline blank-row splice, (2) rows gain a read view / click-to-edit mode replacing the always-on-input rendering, (3) status filter chips + a sticky identity column are layered on top of the row-severity logic Phase 2 already renders. Each phase is a separate session per CLAUDE.md's phase-sizing rule — check in between phases, do not chain them unsupervised.

**Tech Stack:** Next.js App Router, React, TypeScript, Supabase (Postgres), shadcn/ui + Tailwind, Vitest + React Testing Library, `@testing-library/user-event`.

## Global Constraints

- DRY: never duplicate logic — `resolveRowSeverity` must be extracted to a shared location the moment a second consumer needs it (Phase 3).
- No magic numbers/strings: any new literal (labels, storage keys, CSS class fragments carrying meaning) goes in `src/lib/constants/documents.ts` or `src/lib/constants/documents-ui.ts`, matching existing convention.
- Long, self-explanatory names, no abbreviations beyond existing codebase norms (`id`, `url`).
- Every new module/function gets a colocated test in the same change; full suite must pass before any phase is considered done.
- Never remove or loosen an existing test to make a change land — if a phase changes rendering behavior an existing test encoded, that test must be deliberately rewritten to match the new intended behavior (not deleted, not skipped), and the plan calls out every such rewrite explicitly below.
- Business logic stays out of presentational components — server actions and `lib/documents` helpers hold logic; components render.
- No new dependencies without asking first (none are needed for this plan).
- Pre-production: keep working in the single master migration file if any schema change were needed (none is needed for this plan — no migration touched).

---

## Phase 1: Add Row as a dialog form

**Goal for this phase:** Replace the blank-row-splice-then-edit-in-place flow with a dialog form that collects all column values before the row is created.

**Files:**
- Create: `src/components/documents/add-doc-row-dialog.tsx`
- Create: `src/components/documents/add-doc-row-dialog.test.tsx`
- Modify: `src/lib/actions/add-doc-row.ts`
- Modify: `src/lib/actions/add-doc-row.test.ts`
- Modify: `src/components/documents/documents-table-toolbar.tsx`
- Modify: `src/components/documents/documents-table-toolbar.test.tsx`
- Modify: `src/components/documents/documents-table.test.tsx` (tests that assumed inline blank-row editing)
- Modify: `src/lib/constants/documents.ts` (new copy constants)

**Interfaces:**
- Produces: `addDocRow({ partitionId: string, values: Record<string, string> }): Promise<AddDocRowResult>` — signature change (was `{ partitionId: string }`), same `AddDocRowResult` return type (`{ success: true; rowId: string } | { success: false; error: string }`).
- Produces: `AddDocRowDialog` component, props `{ open: boolean; onOpenChange: (open: boolean) => void; partitionId: string; columns: DocColumn[]; onRowAdded: (rowId: string) => void }`.
- Consumes: `DocColumn` type from `@/lib/supabase/queries/documents` (existing: `{ id, key, label, type: "text"|"number"|"date", sortOrder }`).

### Task 1.1: Change `addDocRow` to accept initial values

- [ ] **Step 1: Update the failing test expectations in `add-doc-row.test.ts`**

Replace the file's "inserts a blank row" test and the `mockInsert` assertion to reflect the new signature:

```typescript
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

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

describe("addDocRow", () => {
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
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: {} });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a row with the given values for the given partition on success", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-row-id" }, error: null });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: { srNo: "1", name: "Director A" } });

    expect(mockInsert).toHaveBeenCalledWith({ partition_id: "p1", values: { srNo: "1", name: "Director A" } });
    expect(result).toEqual({ success: true, rowId: "new-row-id" });
  });

  it("inserts a row with empty values when no fields were filled in", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-row-id" }, error: null });
    const { addDocRow } = await import("./add-doc-row");

    await addDocRow({ partitionId: "p1", values: {} });

    expect(mockInsert).toHaveBeenCalledWith({ partition_id: "p1", values: {} });
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: {} });

    expect(result).toEqual({ success: false, error: "Could not add the row. Please try again." });
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/actions/add-doc-row.test.ts`
Expected: FAIL — `mockInsert` called with `{ partition_id: "p1", values: {} }` from the old implementation, but the "with the given values" test expects `{ srNo: "1", name: "Director A" }`.

- [ ] **Step 3: Update `add-doc-row.ts` to accept and forward `values`**

```typescript
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_ROW_ACTION_LOG_LABEL,
  ADD_DOC_ROW_ERROR_WRITE_FAILED,
  DOC_ROWS_TABLE,
} from "@/lib/constants/documents";

const DOC_ROW_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddDocRowResult = { success: true; rowId: string } | { success: false; error: string };

export async function addDocRow({
  partitionId,
  values,
}: {
  partitionId: string;
  values: Record<string, string>;
}): Promise<AddDocRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_ROW_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(DOC_ROWS_TABLE)
    .insert({ partition_id: partitionId, values })
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_ROW_ACTION_LOG_LABEL,
        partitionId,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_ROW_ACTION_LOG_LABEL,
      partitionId,
      rowId: data.id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, rowId: data.id };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/actions/add-doc-row.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/add-doc-row.ts src/lib/actions/add-doc-row.test.ts
git commit -m "feat: accept initial values in addDocRow instead of always inserting blank"
```

### Task 1.2: Add copy constants for the Add Row dialog

- [ ] **Step 1: Add constants to `src/lib/constants/documents.ts`**

Insert near the existing `ADD_DOC_ROW_*` constants (after line 30):

```typescript
export const ADD_DOC_ROW_DIALOG_TITLE = "Add row";
export const ADD_DOC_ROW_DIALOG_SUBMIT_LABEL = "Add row";
export const ADD_DOC_ROW_DIALOG_CANCEL_LABEL = "Cancel";
```

No test needed for this step — pure constants, verified by the component test in Task 1.3 that imports and renders them.

- [ ] **Step 2: Commit**

```bash
git add src/lib/constants/documents.ts
git commit -m "feat: add copy constants for the Add Row dialog"
```

### Task 1.3: Build `AddDocRowDialog`

- [ ] **Step 1: Write the failing test**

Create `src/components/documents/add-doc-row-dialog.test.tsx`:

```typescript
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AddDocRowDialog } from "./add-doc-row-dialog";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

const columns: DocColumn[] = [
  { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
  { id: "c2", key: "kl1", label: "KL", type: "number", sortOrder: 2 },
  { id: "c3", key: "regDate", label: "Reg. Date / Age", type: "date", sortOrder: 3 },
];

describe("AddDocRowDialog", () => {
  beforeEach(() => {
    mockAddDocRow.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders one labeled input per column, typed to match the column type", () => {
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />,
    );

    expect(screen.getByRole("textbox", { name: "SR" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "KL" })).toBeInTheDocument();
    expect(screen.getByLabelText("Reg. Date / Age")).toHaveAttribute("type", "date");
  });

  it("does not render any inputs when the dialog is closed", () => {
    render(
      <AddDocRowDialog open={false} partitionId="p1" columns={columns} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />,
    );

    expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument();
  });

  it("submits the filled values, notifies onRowAdded, and closes the dialog on success", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r9" });
    const onRowAdded = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={onRowAdded} />,
    );

    await user.type(screen.getByRole("textbox", { name: "SR" }), "5");
    await user.type(screen.getByRole("spinbutton", { name: "KL" }), "28");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() =>
      expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1", values: { srNo: "5", kl1: "28", regDate: "" } }),
    );
    expect(onRowAdded).toHaveBeenCalledWith("r9");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an error toast and keeps the dialog open when the add fails", async () => {
    mockAddDocRow.mockResolvedValue({ success: false, error: "boom" });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockAddDocRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/add-doc-row-dialog.test.tsx`
Expected: FAIL with "Cannot find module './add-doc-row-dialog'"

- [ ] **Step 3: Implement `AddDocRowDialog`**

Create `src/components/documents/add-doc-row-dialog.tsx`:

```typescript
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocRow } from "@/lib/actions/add-doc-row";
import {
  ADD_DOC_ROW_DIALOG_CANCEL_LABEL,
  ADD_DOC_ROW_DIALOG_SUBMIT_LABEL,
  ADD_DOC_ROW_DIALOG_TITLE,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const ADD_ROW_SUCCESS_MESSAGE = "Row added";

type AddDocRowDialogProps = {
  open: boolean;
  partitionId: string;
  columns: DocColumn[];
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(columns: DocColumn[]): Record<string, string> {
  return Object.fromEntries(columns.map((column) => [column.key, ""]));
}

export function AddDocRowDialog({ open, partitionId, columns, onOpenChange, onRowAdded }: AddDocRowDialogProps) {
  const [values, setValues] = useState<Record<string, string>>(() => buildEmptyValues(columns));
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setValues(buildEmptyValues(columns));
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addDocRow({ partitionId, values });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_ROW_SUCCESS_MESSAGE);
    onRowAdded(result.rowId);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ADD_DOC_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[22rem] flex-col gap-3 overflow-y-auto py-2">
          {columns.map((column) => (
            <div key={column.id} className="flex flex-col gap-1.5">
              <Label htmlFor={`add-doc-row-${column.id}`}>{column.label}</Label>
              <Input
                id={`add-doc-row-${column.id}`}
                aria-label={column.label}
                type={column.type === "number" ? "number" : column.type === "date" ? "date" : "text"}
                value={values[column.key] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [column.key]: event.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {ADD_DOC_ROW_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {ADD_DOC_ROW_DIALOG_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/add-doc-row-dialog.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/add-doc-row-dialog.tsx src/components/documents/add-doc-row-dialog.test.tsx
git commit -m "feat: add AddDocRowDialog component"
```

### Task 1.4: Wire `AddDocRowDialog` into the toolbar, replacing the direct `addDocRow` call

**Files:**
- Modify: `src/components/documents/documents-table-toolbar.tsx`
- Modify: `src/components/documents/documents-table-toolbar.test.tsx`

- [ ] **Step 1: Update the failing tests in `documents-table-toolbar.test.tsx`**

Replace the file's "calls addDocRow" and "shows an error toast" tests (which assumed a single click immediately calls `addDocRow`) with dialog-driven versions, and update the mock to match the new signature:

```typescript
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTableToolbar } from "./documents-table-toolbar";

const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn() }));
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: vi.fn().mockResolvedValue({ success: true }),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

const columns = [{ id: "c1", key: "srNo", label: "SR", type: "text" as const, sortOrder: 1 }];

describe("DocumentsTableToolbar", () => {
  beforeEach(() => {
    mockAddDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders the Add Row and Columns buttons", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });

  it("opens the Add Row dialog on Add Row click, without calling addDocRow yet", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    expect(screen.getByRole("textbox", { name: "SR" })).toBeInTheDocument();
    expect(mockAddDocRow).not.toHaveBeenCalled();
  });

  it("calls addDocRow with filled values, notifies onRowAdded, and closes the dialog on submit", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r1" });
    const onRowAdded = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={onRowAdded}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "1");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1", values: { srNo: "1" } }));
    expect(onRowAdded).toHaveBeenCalledWith("r1");
    expect(mockToastSuccess).toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument());
  });

  it("does not render a Manage Columns button at rest when isAdmin is true", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Columns dialog from within the Columns popover when isAdmin is true", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^columns$/i }));
    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(screen.getByText("Manage columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete sr/i })).toBeInTheDocument();
  });
});
```

Note: the toolbar no longer calls `router.refresh()` on Add Row itself (the previous behavior refreshed the whole page after every row add) — the new row is already reflected via `onRowAdded`'s existing pin-to-top mechanism in `DocumentsTable`, matching how `AddDocRowDialog` already updates client state, so the removed "expect(mockRefresh).toHaveBeenCalled()" assertion from the old test is intentionally dropped, not lost — the row is visible immediately without a full reload either way.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx`
Expected: FAIL — no dialog opens yet, `addDocRow` still called directly on button click.

- [ ] **Step 3: Update `DocumentsTableToolbar` to open `AddDocRowDialog` instead of calling `addDocRow` directly**

```typescript
"use client";

import { useState } from "react";
import { AddDocRowDialog } from "./add-doc-row-dialog";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";
import { DOC_MANAGE_COLUMNS_DIALOG_TITLE } from "@/lib/constants/documents";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { Button } from "@/components/ui/button";
import type { DocColumn } from "@/lib/supabase/queries/documents";

type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
  onRowAdded: (rowId: string) => void;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
  onRowAdded,
}: DocumentsTableToolbarProps) {
  const [isManageColumnsDialogOpen, setIsManageColumnsDialogOpen] = useState(false);
  const [isAddRowDialogOpen, setIsAddRowDialogOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={() => setIsAddRowDialogOpen(true)}>
          + Add Row
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <DocColumnVisibilityPopover
            partitionId={partitionId}
            columns={columns}
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={onVisibleColumnKeysChange}
            isAdmin={isAdmin}
            onManageColumnsClick={() => setIsManageColumnsDialogOpen(true)}
          />
        </div>
      </div>
      <AddDocRowDialog
        open={isAddRowDialogOpen}
        partitionId={partitionId}
        columns={columns}
        onOpenChange={setIsAddRowDialogOpen}
        onRowAdded={onRowAdded}
      />
      {isAdmin && (
        <ManageEntitiesDialog
          open={isManageColumnsDialogOpen}
          onOpenChange={setIsManageColumnsDialogOpen}
          title={DOC_MANAGE_COLUMNS_DIALOG_TITLE}
          entities={columns.map((column) => ({ id: column.id, label: column.label, meta: column.type }))}
          entityNoun="column"
          onDelete={(columnId) => deleteDocColumn({ columnId })}
        />
      )}
    </>
  );
}
```

Note: `useRouter`/`toast` imports are removed from the toolbar since `AddDocRowDialog` now owns that responsibility directly.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table-toolbar.tsx src/components/documents/documents-table-toolbar.test.tsx
git commit -m "feat: open Add Row as a dialog form instead of splicing a blank row"
```

### Task 1.5: Update `documents-table.test.tsx` tests that assumed the old inline-blank-row flow

**Files:**
- Modify: `src/components/documents/documents-table.test.tsx`

The existing tests "pins a newly added row to the top of the table and highlights it", "keeps a newly added row pinned to the top and highlighted after one of its cells is saved", and "re-pins the most recently added row above an earlier newly added row" all click "Add Row" and immediately expect a textbox with a value — that assumed the old flow where the mocked `addDocRow({ partitionId })` resolves and a blank row appears in the grid ready for typing. With the dialog in place, "Add Row" now opens a dialog; the row is only created (and pinned) after the dialog's own submit. These three tests must be rewritten against the new flow, not deleted.

- [ ] **Step 1: Rewrite the three affected tests**

Replace the three tests (currently at documents-table.test.tsx lines 172-220) with:

```typescript
  it("pins a newly added row to the top of the table and highlights it after dialog submit", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "9");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(dataRows[0].className).toContain("bg-primary/10");
    });
  });

  it("re-pins the most recently added row above an earlier newly added row", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValueOnce({ success: true, rowId: "r2" }).mockResolvedValueOnce({ success: true, rowId: "r1" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.click(screen.getByRole("button", { name: /^add row$/i }));
    await vi.waitFor(() => expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(dataRows).toHaveLength(4);
    });
  });
```

Delete the "keeps a newly added row pinned to the top and highlighted after one of its cells is saved" test outright — it exercised the old always-live-input rendering, which Phase 2 replaces with click-to-edit. Do not silently drop coverage: Phase 2's task list (Task 2.4 below) adds an equivalent "pinned/highlighted row survives entering and leaving edit mode" test that supersedes it.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: FAIL — `addDocRow` mock now requires the dialog flow; old assertions about immediate textbox-with-value no longer hold until Task 1.4's wiring is picked up by `DocumentsTable`'s render tree (it already is, transitively, via `DocumentsTableToolbar`).

- [ ] **Step 3: No production code change needed**

This task only updates tests to match Task 1.4's already-implemented behavior (`DocumentsTable` renders `DocumentsTableToolbar`, which now owns the dialog). If the test still fails after Task 1.4 is committed, re-check that `DocumentsTable` passes `onRowAdded` through unchanged (it already does — no modification expected here).

- [ ] **Step 4: Run the full Documents test suite to verify it passes**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: PASS (all tests, including the two rewritten ones and the one deletion)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table.test.tsx
git commit -m "test: update DocumentsTable Add Row tests for the new dialog flow"
```

### Task 1.6: Full suite + typecheck + build verification for Phase 1

- [ ] **Step 1: Run the full test suite**

Run: `npm test -- --run` (or the project's configured full-suite command — check `package.json` `scripts.test`)
Expected: all tests pass, no regressions outside the files touched above.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: only the pre-existing known errors noted in the roadmap (`use-entry-form.ts`, `use-local-storage-state.ts`), no new ones.

- [ ] **Step 4: Manually verify live**

Start the dev server, log in, open Documents, click "+ Add Row": confirm a dialog opens with one input per column, Cancel discards with no row created, and submitting with some fields filled creates a row with exactly those values (not a blank row needing further editing).

- [ ] **Step 5: Update the roadmap**

In `docs/implementation-roadmap.md`, under the Phase 4 section, add a line noting the Documents UX redesign Phase 1 (Add Row dialog) is complete, following the existing sub-plan entry format.

- [ ] **Step 6: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Documents UX redesign Phase 1 (Add Row dialog) complete"
```

**Checkpoint:** stop here and check in before starting Phase 2, per CLAUDE.md's phase-sizing rule.

---

## Phase 2: Row-level view/edit mode

**Goal for this phase:** Rows default to a read view (plain text + badge, no input chrome); clicking a row's data area enters edit mode for that row only; leaving the row (click-away, Escape, or clicking another row) reverts to read view. This is the highest-impact, highest-risk phase — it changes the primary rendering path for every cell.

**Files:**
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`
- Modify: `src/components/documents/document-cell.tsx`
- Modify: `src/components/documents/document-cell.test.tsx`
- Modify: `src/components/documents/ignore-age-cell.tsx`
- Modify: `src/components/documents/ignore-age-cell.test.tsx`

**Interfaces:**
- Produces: `DocumentCell` gains a new required prop `isRowEditing: boolean`. When `false`, renders as it currently does for `editable={false}` (plain text), but the status badge still renders next to the value (unlike the fully-static viewer path, which the spec keeps unchanged — read view for admin/user still shows badges, viewer role still shows neither).
- Produces: `IgnoreAgeCell` gains a new required prop `isRowEditing: boolean`. When `false` and `editable` is `true`, renders the checkbox in a disabled/read visual state showing its current value (not `null` — `null` was the `editable={false}` viewer behavior only, unchanged).
- Produces: `DocumentsTable` owns `editingRowId: string | null` state; clicking a row's data cells (not the Ignore Age cell, not the delete button) sets `editingRowId` to that row's id; clicking outside the table, pressing Escape, or clicking a different row's data cells changes or clears it.
- Consumes: no changes to `useDocCellAutosave`, `set_doc_row_value` RPC, `bucketExpiryStatus`, `bucketVehicleAgeStatus`.

### Task 2.1: Add `isRowEditing` to `DocumentCell` with read-view rendering

- [ ] **Step 1: Write the failing tests**

Read the current `src/components/documents/document-cell.test.tsx` first to see its existing structure and mocks, then add these cases (adapting existing mock setup for `useDocCellAutosave` as already established in that file):

```typescript
  it("renders plain text with a status badge, no input, when isRowEditing is false", () => {
    render(
      <DocumentCell
        row={{ id: "r1", values: { expiryDate: "2020-01-01" }, ignoreAge: false }}
        column={{ id: "c1", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing={false}
        rowLabel="row 1"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("2020-01-01")).toBeInTheDocument();
  });

  it("renders a live input with badge and save indicator when isRowEditing is true", () => {
    render(
      <DocumentCell
        row={{ id: "r1", values: { expiryDate: "2020-01-01" }, ignoreAge: false }}
        column={{ id: "c1", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="row 1"
      />,
    );

    expect(screen.getByLabelText("Expiry Date")).toBeInTheDocument();
  });

  it("renders static text with no input regardless of isRowEditing when editable is false", () => {
    render(
      <DocumentCell
        row={{ id: "r1", values: { expiryDate: "2020-01-01" }, ignoreAge: false }}
        column={{ id: "c1", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }}
        isAgeColumn={false}
        warnDays={30}
        editable={false}
        isRowEditing
        rowLabel="row 1"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/document-cell.test.tsx`
Expected: FAIL — `isRowEditing` prop not yet accepted/used; read view not yet implemented for `editable && !isRowEditing`.

- [ ] **Step 3: Implement read-view rendering in `DocumentCell`**

```typescript
"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CellSaveIndicator } from "./cell-save-indicator";
import { useDocCellAutosave } from "@/hooks/use-doc-cell-autosave";
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { DOC_CELL_DEBOUNCE_MS, DOCUMENT_STATUS_BADGE_VARIANT, DOCUMENT_STATUS_LABEL } from "@/lib/constants/documents-ui";
import type { DocColumn, DocRow } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentCellProps = {
  row: DocRow;
  column: DocColumn;
  isAgeColumn: boolean;
  warnDays: number;
  editable: boolean;
  isRowEditing: boolean;
  rowLabel: string;
};

export function DocumentCell({ row, column, isAgeColumn, warnDays, editable, isRowEditing, rowLabel }: DocumentCellProps) {
  const initialValue = row.values[column.key] ?? "";
  const { value, status, onChange, commitNow } = useDocCellAutosave({
    rowId: row.id,
    columnKey: column.key,
    initialValue,
    debounceMs: DOC_CELL_DEBOUNCE_MS,
    rowLabel,
    columnLabel: column.label,
  });

  // "today" is a server/client clock-skew hazard for SSR hydration, so the status badge
  // is computed client-side only, after mount, keeping the first paint hydration-safe.
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => setHasMounted(true), []);

  const dateStatus =
    column.type === "date" && hasMounted
      ? isAgeColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays)
      : "none";
  const badgeVariant = DOCUMENT_STATUS_BADGE_VARIANT[dateStatus];

  if (!editable || !isRowEditing) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[13px]">{initialValue}</span>
        {editable && column.type === "date" && badgeVariant && (
          <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[dateStatus]}</Badge>
        )}
      </div>
    );
  }

  if (column.type === "date") {
    return (
      <div className="flex items-center gap-2">
        <Input
          type="date"
          aria-label={column.label}
          value={value}
          className={cn("h-8 w-36", status === "error" && "border-destructive")}
          onChange={(event) => commitNow(event.target.value)}
        />
        {badgeVariant && <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[dateStatus]}</Badge>}
        <CellSaveIndicator status={status} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type={column.type === "number" ? "number" : "text"}
        aria-label={column.label}
        value={value}
        className={cn("h-8 w-full", status === "error" && "border-destructive")}
        onChange={(event) => onChange(event.target.value)}
      />
      <CellSaveIndicator status={status} />
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/document-cell.test.tsx`
Expected: PASS (all existing tests plus the 3 new ones — existing tests that render with `editable` alone now need `isRowEditing` added; update any pre-existing test call sites in this same file to pass `isRowEditing` explicitly, matching whichever behavior each test was already exercising)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/document-cell.tsx src/components/documents/document-cell.test.tsx
git commit -m "feat: add read-view rendering to DocumentCell via isRowEditing prop"
```

### Task 2.2: Add `isRowEditing` to `IgnoreAgeCell`

- [ ] **Step 1: Write the failing tests**

Read the current `src/components/documents/ignore-age-cell.test.tsx` first, then add:

```typescript
  it("renders a disabled checkbox reflecting the current value when isRowEditing is false", () => {
    render(<IgnoreAgeCell row={{ id: "r1", values: {}, ignoreAge: true }} editable isRowEditing={false} />);

    const checkbox = screen.getByRole("checkbox", { name: "Ignore Age" });
    expect(checkbox).toBeDisabled();
    expect(checkbox).toBeChecked();
  });

  it("renders an interactive checkbox when isRowEditing is true", () => {
    render(<IgnoreAgeCell row={{ id: "r1", values: {}, ignoreAge: false }} editable isRowEditing />);

    expect(screen.getByRole("checkbox", { name: "Ignore Age" })).toBeEnabled();
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/ignore-age-cell.test.tsx`
Expected: FAIL — `isRowEditing` prop not yet accepted.

- [ ] **Step 3: Implement `isRowEditing` handling in `IgnoreAgeCell`**

```typescript
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { updateDocRowIgnoreAge } from "@/lib/actions/update-doc-row-ignore-age";
import type { DocRow } from "@/lib/supabase/queries/documents";

const IGNORE_AGE_SAVE_ERROR_TOAST = "Could not save the Ignore Age setting for this row";

type IgnoreAgeCellProps = {
  row: DocRow;
  editable: boolean;
  isRowEditing: boolean;
};

export function IgnoreAgeCell({ row, editable, isRowEditing }: IgnoreAgeCellProps) {
  const [ignoreAge, setIgnoreAge] = useState(row.ignoreAge);

  if (!editable) {
    return null;
  }

  async function handleCheckedChange(checked: boolean) {
    setIgnoreAge(checked);
    const result = await updateDocRowIgnoreAge({ rowId: row.id, ignoreAge: checked });
    if (!result.success) {
      setIgnoreAge(!checked);
      toast.error(IGNORE_AGE_SAVE_ERROR_TOAST);
    }
  }

  return (
    <Checkbox
      checked={ignoreAge}
      onCheckedChange={handleCheckedChange}
      disabled={!isRowEditing}
      aria-label="Ignore Age"
    />
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/ignore-age-cell.test.tsx`
Expected: PASS (existing tests plus 2 new ones — update existing call sites in this file to pass `isRowEditing` explicitly)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/ignore-age-cell.tsx src/components/documents/ignore-age-cell.test.tsx
git commit -m "feat: disable IgnoreAgeCell checkbox outside of row edit mode"
```

### Task 2.3: Wire row-level click-to-edit state into `DocumentsTable`

**Files:**
- Modify: `src/components/documents/documents-table.tsx`

- [ ] **Step 1: Write the failing tests**

Add to `src/components/documents/documents-table.test.tsx` (after existing tests, before the final closing brace):

```typescript
  it("renders every row as static text, no inputs, before any row is clicked", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("enters edit mode for a row when its data cell is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Director A");
  });

  it("only one row is in edit mode at a time", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));
    await user.click(screen.getByText("Director B"));

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Director B");
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("exits edit mode when Escape is pressed", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("does not enter edit mode when the Ignore Age checkbox is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={vehiclePartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("checkbox", { name: "Ignore Age" }));

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: FAIL — rows currently always render inputs (no read view exists yet at the table level), so "before any row is clicked" and click-to-edit tests fail.

- [ ] **Step 3: Implement `editingRowId` state and click handling in `DocumentsTable`**

```typescript
"use client";

import { useEffect, useRef, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentCell } from "./document-cell";
import { IgnoreAgeCell } from "./ignore-age-cell";
import { DocumentsTableToolbar } from "./documents-table-toolbar";
import { DeleteDocRowButton } from "./delete-doc-row-button";
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { formatVehicleAge } from "@/lib/documents/format-vehicle-age";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX } from "@/lib/constants/documents";
import { NEWLY_ADDED_DOC_ROW_CLASS_NAME } from "@/lib/constants/documents-ui";

const IGNORE_AGE_COLUMN_LABEL = "Ignore Age";
const FALLBACK_ROW_LABEL = "this row";

type DocumentsTableProps = {
  partition: DocPartition;
  warnDays: number;
  editable: boolean;
  isAdmin: boolean;
};

function resolveRowLabel(partition: DocPartition, rowValues: Record<string, string>): string {
  const firstTextColumn = partition.columns.find((column) => column.type === "text");
  if (!firstTextColumn) return FALLBACK_ROW_LABEL;
  const value = rowValues[firstTextColumn.key];
  return value && value.trim().length > 0 ? value : FALLBACK_ROW_LABEL;
}

function sortRowsWithNewlyAddedFirst(rows: DocRow[], newlyAddedRowIds: string[]): DocRow[] {
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  const newlyAddedRows = newlyAddedRowIds.map((id) => rowsById.get(id)).filter((row): row is DocRow => row !== undefined);
  const newlyAddedRowIdSet = new Set(newlyAddedRowIds);
  const remainingRows = rows.filter((row) => !newlyAddedRowIdSet.has(row.id));
  return [...newlyAddedRows, ...remainingRows];
}

function resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null {
  const dateColumns = partition.columns.filter((column) => column.type === "date");
  let worst: "expired" | "warning" | null = null;

  for (const column of dateColumns) {
    const value = row.values[column.key] ?? "";
    const status =
      column.key === partition.ageColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays);

    if (status === "expired") return "expired";
    if (status === "warning") worst = "warning";
  }

  return worst;
}

export function DocumentsTable({ partition, warnDays, editable, isAdmin }: DocumentsTableProps) {
  const hasAgeColumn = partition.ageColumn !== null;
  const allColumnKeys = partition.columns.map((column) => column.key);
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<string[]>(
    `${DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX}:${partition.id}`,
    allColumnKeys,
  );
  const visibleColumns = partition.columns.filter((column) => visibleColumnKeys.includes(column.key));
  const [newlyAddedRowIds, setNewlyAddedRowIds] = useState<string[]>([]);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const orderedRows = sortRowsWithNewlyAddedFirst(partition.rows, newlyAddedRowIds);

  function handleRowAdded(rowId: string) {
    setNewlyAddedRowIds((currentIds) => [rowId, ...currentIds]);
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (tableContainerRef.current && !tableContainerRef.current.contains(event.target as Node)) {
        setEditingRowId(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setEditingRowId(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={tableContainerRef} className="border border-border bg-card">
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
          isAdmin={isAdmin}
          onRowAdded={handleRowAdded}
        />
      )}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {visibleColumns.map((column) => (
                <TableHead
                  key={column.id}
                  className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  {column.label}
                </TableHead>
              ))}
              {hasAgeColumn && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {IGNORE_AGE_COLUMN_LABEL}
                </TableHead>
              )}
              {isAdmin && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {orderedRows.map((row) => {
              const severity = resolveRowSeverity(partition, row, warnDays);
              const isNewlyAdded = newlyAddedRowIds.includes(row.id);
              const isRowEditing = editable && editingRowId === row.id;
              const firstTextColumn = partition.columns.find((column) => column.type === "text");
              return (
                <TableRow
                  key={row.id}
                  onClick={() => editable && setEditingRowId(row.id)}
                  className={cn(
                    "border-b-border hover:bg-white/3",
                    editable && "cursor-pointer",
                    severity === "expired" && "shadow-[inset_3px_0_0_var(--destructive)]",
                    severity === "warning" && "shadow-[inset_3px_0_0_var(--warning)]",
                    isNewlyAdded && NEWLY_ADDED_DOC_ROW_CLASS_NAME,
                  )}
                >
                  {visibleColumns.map((column) => (
                    <TableCell key={column.id}>
                      <DocumentCell
                        row={row}
                        column={column}
                        isAgeColumn={column.key === partition.ageColumn}
                        warnDays={warnDays}
                        editable={editable}
                        isRowEditing={isRowEditing}
                        rowLabel={resolveRowLabel(partition, row.values)}
                      />
                      {hasAgeColumn && column === firstTextColumn && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatVehicleAge(row.values[partition.ageColumn ?? ""] ?? "")}
                        </div>
                      )}
                    </TableCell>
                  ))}
                  {hasAgeColumn && (
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <IgnoreAgeCell row={row} editable={editable} isRowEditing={isRowEditing} />
                    </TableCell>
                  )}
                  {isAdmin && (
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <DeleteDocRowButton rowId={row.id} rowLabel={resolveRowLabel(partition, row.values)} />
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

Note: `resolveRowSeverity` stays local to this file in Phase 2 — Phase 3 (Task 3.1) is where it gets extracted to a shared module, once the filter-chip count computation becomes its second consumer, per the DRY-on-second-use rule in Global Constraints.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: PASS — including the 5 new tests and all previously-passing tests. Note: the pre-existing test "renders every cell as static text, with no inputs, when not editable" and others asserting textbox presence for `editable=true` rows now need review — with Phase 2's read-default, `editable=true` rows also render no textboxes until clicked. Update any such assertions in this pass to click the row first if the test's intent was to verify editable-role input rendering (not to verify read-view rendering, which is now the default and covered by the new "renders every row as static text... before any row is clicked" test).

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: row-level click-to-edit mode replacing always-on inputs"
```

### Task 2.4: Add the row-survives-edit-mode-transition regression test (supersedes the deleted Phase 1 test)

**Files:**
- Modify: `src/components/documents/documents-table.test.tsx`

- [ ] **Step 1: Write the test**

```typescript
  it("keeps a newly added row pinned to the top and highlighted after entering and leaving edit mode", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "9");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(dataRows[0].className).toContain("bg-primary/10");
    });

    const pinnedRow = screen.getAllByRole("row").slice(1)[0];
    await user.click(pinnedRow);
    await user.keyboard("{Escape}");

    const rowAfterEdit = screen.getAllByRole("row").slice(1)[0];
    expect(rowAfterEdit.className).toContain("bg-primary/10");
  });
```

- [ ] **Step 2: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: PASS — this test should already pass given Task 2.3's implementation, since row identity/highlight state (`newlyAddedRowIds`) is independent of `editingRowId`. If it fails, the bug is in Task 2.3's `TableRow` `className` computation dropping `isNewlyAdded` styling based on edit state — it must not.

- [ ] **Step 3: Commit**

```bash
git add src/components/documents/documents-table.test.tsx
git commit -m "test: verify newly-added row highlight survives edit mode entry/exit"
```

### Task 2.5: Full suite + typecheck + build verification for Phase 2

- [ ] **Step 1: Run the full test suite**

Run: `npm test -- --run`
Expected: all tests pass.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: only the same pre-existing known errors, no new ones.

- [ ] **Step 4: Manually verify live**

Start the dev server, log in as admin, open Documents: confirm rows render as calm text with badges by default, clicking a row reveals inputs for that row only, clicking another row switches which row is editable, clicking outside or pressing Escape reverts to read view, and the Ignore Age checkbox/row-delete button don't trigger edit mode when clicked directly. Also verify as the `other` (viewer) role that nothing changed there — still fully static, no click-to-edit affordance.

- [ ] **Step 5: Update the roadmap**

Add a line to `docs/implementation-roadmap.md` under Phase 4 noting Phase 2 (row view/edit mode) of the Documents UX redesign is complete.

- [ ] **Step 6: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Documents UX redesign Phase 2 (row view/edit mode) complete"
```

**Checkpoint:** stop here and check in before starting Phase 3.

---

## Phase 3: Status filter chips + sticky identity column

**Goal for this phase:** Extract `resolveRowSeverity` to a shared module (now that filter-chip counts are a second consumer), add All/Expired/Warning/OK filter chips above the table, and pin the identity column while scrolling horizontally.

**Files:**
- Create: `src/lib/documents/row-severity.ts`
- Create: `src/lib/documents/row-severity.test.ts`
- Create: `src/components/documents/documents-status-filter-chips.tsx`
- Create: `src/components/documents/documents-status-filter-chips.test.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`
- Modify: `src/lib/constants/documents-ui.ts`

**Interfaces:**
- Produces: `resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null` — moved as-is from `documents-table.tsx` into `src/lib/documents/row-severity.ts`, same signature, same behavior.
- Produces: `DocumentsStatusFilterChips` component, props `{ counts: { expired: number; warning: number; ok: number }; activeFilter: "all" | "expired" | "warning" | "ok"; onFilterChange: (filter: "all" | "expired" | "warning" | "ok") => void }`.
- Consumes: `DocPartition`, `DocRow` types from `@/lib/supabase/queries/documents`.

### Task 3.1: Extract `resolveRowSeverity` to `src/lib/documents/row-severity.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/documents/row-severity.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { resolveRowSeverity } from "./row-severity";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";

const partition: DocPartition = {
  id: "p1",
  name: "DSC",
  sortOrder: 1,
  ageColumn: null,
  columns: [{ id: "c1", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }],
  rows: [],
};

function buildRow(values: Record<string, string>): DocRow {
  return { id: "r1", values, ignoreAge: false };
}

describe("resolveRowSeverity", () => {
  it("returns 'expired' when any date column is expired", () => {
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: "2020-01-01" }), 30)).toBe("expired");
  });

  it("returns 'warning' when no column is expired but one is within the warning window", () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 5);
    const isoSoon = soon.toISOString().slice(0, 10);
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: isoSoon }), 30)).toBe("warning");
  });

  it("returns null when all date columns are OK", () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 5);
    const isoFuture = future.toISOString().slice(0, 10);
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: isoFuture }), 30)).toBeNull();
  });

  it("returns null when the row has no date value set", () => {
    expect(resolveRowSeverity(partition, buildRow({}), 30)).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/lib/documents/row-severity.test.ts`
Expected: FAIL with "Cannot find module './row-severity'"

- [ ] **Step 3: Create `row-severity.ts` with the function moved from `documents-table.tsx`**

```typescript
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";

export function resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null {
  const dateColumns = partition.columns.filter((column) => column.type === "date");
  let worst: "expired" | "warning" | null = null;

  for (const column of dateColumns) {
    const value = row.values[column.key] ?? "";
    const status =
      column.key === partition.ageColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays);

    if (status === "expired") return "expired";
    if (status === "warning") worst = "warning";
  }

  return worst;
}
```

- [ ] **Step 4: Remove the inline `resolveRowSeverity` from `documents-table.tsx` and import it instead**

In `src/components/documents/documents-table.tsx`: delete the local `function resolveRowSeverity(...) {...}` definition, and add `import { resolveRowSeverity } from "@/lib/documents/row-severity";` to the top of the file alongside the other `@/lib/documents/*` imports.

- [ ] **Step 5: Run the tests to verify everything passes**

Run: `npx vitest run src/lib/documents/row-severity.test.ts src/components/documents/documents-table.test.tsx`
Expected: PASS — `documents-table.test.tsx`'s existing severity-stripe tests continue to pass unchanged, since behavior is identical, only the code's location moved.

- [ ] **Step 6: Commit**

```bash
git add src/lib/documents/row-severity.ts src/lib/documents/row-severity.test.ts src/components/documents/documents-table.tsx
git commit -m "refactor: extract resolveRowSeverity to lib/documents, DRY per second consumer"
```

### Task 3.2: Add status filter chip copy constants

- [ ] **Step 1: Add constants to `src/lib/constants/documents-ui.ts`**

Append:

```typescript
export const DOC_STATUS_FILTER_LABELS = {
  all: "All",
  expired: "Expired",
  warning: "Warning",
  ok: "OK",
} as const;

export type DocStatusFilterValue = keyof typeof DOC_STATUS_FILTER_LABELS;
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/constants/documents-ui.ts
git commit -m "feat: add status filter chip label constants"
```

### Task 3.3: Build `DocumentsStatusFilterChips`

- [ ] **Step 1: Write the failing test**

Create `src/components/documents/documents-status-filter-chips.test.tsx`:

```typescript
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocumentsStatusFilterChips } from "./documents-status-filter-chips";

describe("DocumentsStatusFilterChips", () => {
  it("renders All, Expired, Warning, and OK chips with their counts", () => {
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="all"
        onFilterChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /all/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /expired.*4/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /warning.*2/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^ok.*22/i })).toBeInTheDocument();
  });

  it("calls onFilterChange with the clicked filter's value", async () => {
    const onFilterChange = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="all"
        onFilterChange={onFilterChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /expired.*4/i }));

    expect(onFilterChange).toHaveBeenCalledWith("expired");
  });

  it("marks the active filter chip as pressed", () => {
    render(
      <DocumentsStatusFilterChips
        counts={{ expired: 4, warning: 2, ok: 22 }}
        activeFilter="expired"
        onFilterChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /expired.*4/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /all/i })).toHaveAttribute("aria-pressed", "false");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/documents-status-filter-chips.test.tsx`
Expected: FAIL with "Cannot find module './documents-status-filter-chips'"

- [ ] **Step 3: Implement `DocumentsStatusFilterChips`**

```typescript
"use client";

import { Button } from "@/components/ui/button";
import { DOC_STATUS_FILTER_LABELS, type DocStatusFilterValue } from "@/lib/constants/documents-ui";
import { cn } from "@/lib/utils";

type DocumentsStatusFilterChipsProps = {
  counts: { expired: number; warning: number; ok: number };
  activeFilter: DocStatusFilterValue;
  onFilterChange: (filter: DocStatusFilterValue) => void;
};

export function DocumentsStatusFilterChips({ counts, activeFilter, onFilterChange }: DocumentsStatusFilterChipsProps) {
  const totalCount = counts.expired + counts.warning + counts.ok;
  const chipCounts: Record<DocStatusFilterValue, number> = {
    all: totalCount,
    expired: counts.expired,
    warning: counts.warning,
    ok: counts.ok,
  };

  return (
    <div className="flex items-center gap-1.5">
      {(Object.keys(DOC_STATUS_FILTER_LABELS) as DocStatusFilterValue[]).map((filter) => (
        <Button
          key={filter}
          type="button"
          variant={activeFilter === filter ? "default" : "outline"}
          size="sm"
          aria-pressed={activeFilter === filter}
          onClick={() => onFilterChange(filter)}
          className={cn("h-7 px-2.5 text-[12px]", filter === "expired" && "data-[state=active]:bg-destructive")}
        >
          {DOC_STATUS_FILTER_LABELS[filter]} {chipCounts[filter]}
        </Button>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/documents-status-filter-chips.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-status-filter-chips.tsx src/components/documents/documents-status-filter-chips.test.tsx
git commit -m "feat: add DocumentsStatusFilterChips component"
```

### Task 3.4: Wire filter chips + sticky identity column into `DocumentsTable`

**Files:**
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`

- [ ] **Step 1: Write the failing tests**

Add to `documents-table.test.tsx`:

```typescript
  it("renders status filter chips above the table", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /^all/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /expired/i })).toBeInTheDocument();
  });

  it("filters rows to only Expired-severity rows when the Expired chip is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /expired/i }));

    expect(screen.getByText("Director B")).toBeInTheDocument();
    expect(screen.queryByText("Director A")).not.toBeInTheDocument();
  });

  it("shows all rows again when the All chip is clicked after filtering", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /expired/i }));
    await user.click(screen.getByRole("button", { name: /^all/i }));

    expect(screen.getByText("Director A")).toBeInTheDocument();
    expect(screen.getByText("Director B")).toBeInTheDocument();
  });

  it("applies sticky positioning to the identity column header", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const headers = screen.getAllByRole("columnheader");
    const identityHeader = headers.find((header) => header.textContent === "SR");
    expect(identityHeader?.className).toContain("sticky");
    expect(identityHeader?.className).toContain("left-0");
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: FAIL — no filter chips rendered yet, no sticky-left column yet.

- [ ] **Step 3: Wire filter state and sticky column into `DocumentsTable`**

Modify `src/components/documents/documents-table.tsx`:

Add imports:
```typescript
import { DocumentsStatusFilterChips } from "./documents-status-filter-chips";
import type { DocStatusFilterValue } from "@/lib/constants/documents-ui";
```

Add a helper (near the top-level functions, after `resolveRowLabel`):
```typescript
function filterRowsBySeverity(
  rows: DocRow[],
  partition: DocPartition,
  warnDays: number,
  filter: DocStatusFilterValue,
): DocRow[] {
  if (filter === "all") return rows;
  return rows.filter((row) => {
    const severity = resolveRowSeverity(partition, row, warnDays);
    if (filter === "expired") return severity === "expired";
    if (filter === "warning") return severity === "warning";
    return severity === null;
  });
}
```

Inside the `DocumentsTable` component body, add state and derive counts/filtered rows:
```typescript
  const [statusFilter, setStatusFilter] = useState<DocStatusFilterValue>("all");
  const severityCounts = partition.rows.reduce(
    (counts, row) => {
      const severity = resolveRowSeverity(partition, row, warnDays);
      if (severity === "expired") counts.expired += 1;
      else if (severity === "warning") counts.warning += 1;
      else counts.ok += 1;
      return counts;
    },
    { expired: 0, warning: 0, ok: 0 },
  );
  const filteredRows = filterRowsBySeverity(partition.rows, partition, warnDays, statusFilter);
  const orderedRows = sortRowsWithNewlyAddedFirst(filteredRows, newlyAddedRowIds);
```

(This replaces the existing `const orderedRows = sortRowsWithNewlyAddedFirst(partition.rows, newlyAddedRowIds);` line — filter first, then reorder newly-added-first within the filtered set.)

Render the chips between the toolbar and the table (inside the outer `div`, before `<div className="overflow-x-auto">`):
```typescript
      <div className="border-b border-border bg-card px-4 py-2.5">
        <DocumentsStatusFilterChips counts={severityCounts} activeFilter={statusFilter} onFilterChange={setStatusFilter} />
      </div>
```

Add sticky positioning to the identity column's header and cells. The identity column is the same one `resolveRowLabel` picks — the first `type: "text"` column, if it's currently visible. Compute once near the top of the component body:
```typescript
  const identityColumnKey = partition.columns.find((column) => column.type === "text")?.key;
```

In the header row, change the per-column `TableHead` to apply sticky-left only to the identity column:
```typescript
              {visibleColumns.map((column) => (
                <TableHead
                  key={column.id}
                  className={cn(
                    "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    column.key === identityColumnKey && "left-0 z-20",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
```

(`cn` is already imported; `TableHead`'s className prop composition already supports this pattern from the existing `sticky top-0` usage.)

In the row body, apply the same sticky-left treatment to the matching `TableCell`:
```typescript
                  {visibleColumns.map((column) => (
                    <TableCell
                      key={column.id}
                      className={cn(column.key === identityColumnKey && "sticky left-0 z-10 bg-card")}
                    >
                      <DocumentCell
                        row={row}
                        column={column}
                        isAgeColumn={column.key === partition.ageColumn}
                        warnDays={warnDays}
                        editable={editable}
                        isRowEditing={isRowEditing}
                        rowLabel={resolveRowLabel(partition, row.values)}
                      />
                      {hasAgeColumn && column === firstTextColumn && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatVehicleAge(row.values[partition.ageColumn ?? ""] ?? "")}
                        </div>
                      )}
                    </TableCell>
                  ))}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/documents-table.test.tsx`
Expected: PASS — all new filter/sticky tests plus all previously-passing tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: add status filter chips and sticky identity column to DocumentsTable"
```

### Task 3.5: Full suite + typecheck + build verification for Phase 3

- [ ] **Step 1: Run the full test suite**

Run: `npm test -- --run`
Expected: all tests pass.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no new errors.

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: only the same pre-existing known errors, no new ones.

- [ ] **Step 4: Manually verify live**

Start the dev server, log in as admin, open the Vehicle Documents partition (16 columns): confirm filter chips show correct counts, clicking Expired/Warning/OK filters the visible rows and clicking All restores them, and scrolling the table horizontally keeps the identity column (Registration No) pinned in view with a solid background (no visual bleed-through from scrolled content behind it). Check this specifically in both light and dark mode if the app supports both, since `bg-card` must stay opaque under the sticky column at all scroll positions.

- [ ] **Step 5: Update the roadmap**

Add a line to `docs/implementation-roadmap.md` under Phase 4 noting Phase 3 (status filters + sticky column) of the Documents UX redesign is complete, and mark the overall Documents UX redesign as complete.

- [ ] **Step 6: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Documents UX redesign Phase 3 (filters + sticky column) complete"
```

---

## Self-Review Notes

**Spec coverage:**
- Spec Section 1 (row-level view/edit mode) → Phase 2, Tasks 2.1-2.5. Covered.
- Spec Section 2 (status filter chips + sticky identity column) → Phase 3, Tasks 3.1-3.5. Covered.
- Spec Section 3 (Add Row dialog) → Phase 1, Tasks 1.1-1.6. Covered.
- Spec's "What doesn't change" list (autosave pipeline, bucketing logic, Manage Columns/Partitions, role gating, row delete, Ignore Age's core toggle logic, partition rail, alert banner) — none of these are touched by any task above; verified by re-reading each task's Files list.
- Spec's recommended phase order (Section 3 first, then Section 1, then Section 2) — matches this plan's Phase 1/2/3 ordering exactly.

**Placeholder scan:** no TBD/TODO markers; every step has complete code, not descriptions of code.

**Type consistency:** `DocumentCell`'s new `isRowEditing: boolean` prop name and `IgnoreAgeCell`'s matching prop are used identically across Tasks 2.1, 2.2, and 2.3's `DocumentsTable` call sites. `resolveRowSeverity`'s signature is unchanged across its Task 2.3 (inline) and Task 3.1 (extracted) locations. `AddDocRowDialog`'s `onRowAdded: (rowId: string) => void` matches `DocumentsTable`'s existing `handleRowAdded` signature unchanged since Phase 1 only changes what calls it, not its shape. `addDocRow`'s new `values: Record<string, string>` parameter is threaded consistently through Task 1.1 (action), Task 1.3 (`AddDocRowDialog`), and Task 1.4 (toolbar test) call sites.
