# Partitions Manage Popover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Documents tab sidebar's two standalone controls (`+ Add Partition` row, `Manage Partitions` row) with a single popover trigger that contains an inline add-partition form and a manage-partitions action, matching the existing `Columns` popover pattern used in the table toolbar.

**Architecture:** New client component `PartitionsManagePopover` (modeled on `DocColumnVisibilityPopover`) wraps a shadcn `Popover`. `DocumentsPageClient` renders this single component instead of `AddDocPartitionControl` + a `Button`, and still owns `ManageEntitiesDialog` and the `isManagePartitionsDialogOpen` state exactly as it does today — the popover only reports "manage was clicked" via a callback prop, it does not own the dialog.

**Tech Stack:** Next.js App Router, React, TypeScript, shadcn/ui (`Popover`, `Button`, `Input`, `Label`), Vitest + Testing Library.

## Global Constraints

- All new UI copy strings go in `src/lib/constants/documents.ts` as named exports — no inline string literals for labels (per CLAUDE.md "no magic strings").
- No new dependencies.
- Every new module/component gets a test in the same change; full test suite must pass before this is considered done.
- Soft-delete / auth / server-action behavior for partitions is untouched — this plan is UI-only.
- Follow existing code patterns exactly (popover open/close handling, toast usage, `router.refresh()` usage) rather than inventing new idioms.

---

### Task 1: Add `PartitionsManagePopover` component with its test

**Files:**
- Create: `src/components/documents/partitions-manage-popover.tsx`
- Create: `src/components/documents/partitions-manage-popover.test.tsx`
- Modify: `src/lib/constants/documents.ts`

**Interfaces:**
- Consumes:
  - `addDocPartition({ name: string }): Promise<{ success: true; partitionId: string } | { success: false; error: string }>` from `@/lib/actions/add-doc-partition` (signature confirmed in `src/lib/actions/add-doc-partition.ts:26`).
  - `useRouter().refresh()` from `next/navigation`.
  - `toast.success` / `toast.error` from `sonner`.
- Produces (used by Task 2):
  - Component `PartitionsManagePopover` with props:
    ```ts
    type PartitionsManagePopoverProps = {
      editable: boolean;
      isAdmin: boolean;
      onCreated: (partitionId: string) => void;
      onManagePartitionsClick: () => void;
    };
    ```
  - Renders nothing (`null`) when `!editable && !isAdmin`.
  - Trigger button accessible name matches `/\+ partition/i` (so `getByRole("button", { name: /add partition/i })`-style queries in Task 2 must be updated to match the new label — see Task 2).
  - Inside the popover: an "Add partition" inline form (input + Create + Cancel) shown only when `editable`; a "Manage Partitions" footer button shown only when `isAdmin`, which calls `onManagePartitionsClick()` and closes the popover.

- [ ] **Step 1: Add the new constant**

Add to `src/lib/constants/documents.ts`, directly below `DOC_COLUMNS_POPOVER_TRIGGER_LABEL` group (after line 53, `DOC_COLUMNS_POPOVER_ADD_COLUMN_LABEL`):

```ts
export const DOC_PARTITIONS_POPOVER_TRIGGER_LABEL = "+ Partition";
export const DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL = "Add partition";
```

(`DOC_MANAGE_PARTITIONS_BUTTON_LABEL` and `DOC_MANAGE_PARTITIONS_DIALOG_TITLE` already exist at lines 56 and 58 — reuse them, do not duplicate.)

- [ ] **Step 2: Write the failing test file**

```tsx
// src/components/documents/partitions-manage-popover.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PartitionsManagePopover } from "./partitions-manage-popover";

const mockAddDocPartition = vi.fn();
vi.mock("@/lib/actions/add-doc-partition", () => ({
  addDocPartition: (...args: unknown[]) => mockAddDocPartition(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("PartitionsManagePopover", () => {
  beforeEach(() => {
    mockAddDocPartition.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders nothing when not editable and not admin", () => {
    const { container } = render(
      <PartitionsManagePopover
        editable={false}
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a + Partition trigger when editable", () => {
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("shows the inline add-partition form when editable and opened", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("does not show the add-partition form when not editable, even if admin", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable={false}
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
  });

  it("submits the inline add-partition form, refreshes, and calls onCreated", async () => {
    mockAddDocPartition.mockResolvedValue({ success: true, partitionId: "new-p" });
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={onCreated}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockAddDocPartition).toHaveBeenCalledWith({ name: "Fixed Deposits" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledWith("new-p");
  });

  it("shows an error toast and keeps the form open when the create fails", async () => {
    mockAddDocPartition.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("does not render a Manage Partitions entry when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByRole("button", { name: /manage partitions/i })).not.toBeInTheDocument();
  });

  it("renders a + Partition trigger for admin-only (not editable) so Manage Partitions is reachable", async () => {
    const user = userEvent.setup();
    const onManagePartitionsClick = vi.fn();
    render(
      <PartitionsManagePopover
        editable={false}
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={onManagePartitionsClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(onManagePartitionsClick).toHaveBeenCalled();
  });

  it("calls onManagePartitionsClick and closes the popover when Manage Partitions is clicked", async () => {
    const user = userEvent.setup();
    const onManagePartitionsClick = vi.fn();
    render(
      <PartitionsManagePopover
        editable
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={onManagePartitionsClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(onManagePartitionsClick).toHaveBeenCalled();
    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
  });

  it("collapses the add-partition form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
    expect(mockAddDocPartition).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npx vitest run src/components/documents/partitions-manage-popover.test.tsx`
Expected: FAIL — `Cannot find module './partitions-manage-popover'`

- [ ] **Step 4: Write the component implementation**

```tsx
// src/components/documents/partitions-manage-popover.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocPartition } from "@/lib/actions/add-doc-partition";
import {
  DOC_MANAGE_PARTITIONS_BUTTON_LABEL,
  DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL,
  DOC_PARTITIONS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/documents";

const ADD_PARTITION_SUCCESS_MESSAGE = "Partition added";

type PartitionsManagePopoverProps = {
  editable: boolean;
  isAdmin: boolean;
  onCreated: (partitionId: string) => void;
  onManagePartitionsClick: () => void;
};

export function PartitionsManagePopover({
  editable,
  isAdmin,
  onCreated,
  onManagePartitionsClick,
}: PartitionsManagePopoverProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!editable && !isAdmin) {
    return null;
  }

  function resetForm() {
    setName("");
  }

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (!nextOpen) resetForm();
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addDocPartition({ name });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_PARTITION_SUCCESS_MESSAGE);
    router.refresh();
    onCreated(result.partitionId);
    resetForm();
    setIsOpen(false);
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Plus className="size-3.5" />
          {DOC_PARTITIONS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        {editable && (
          <div className="flex flex-col gap-2 p-3">
            <Label htmlFor="new-doc-partition-name" className="sr-only">
              Partition name
            </Label>
            <Input
              id="new-doc-partition-name"
              aria-label="Partition name"
              placeholder={DOC_PARTITIONS_POPOVER_ADD_PARTITION_LABEL}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="h-8 text-[12.5px]"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <Button type="button" size="sm" className="flex-1" onClick={handleSubmit} disabled={isSubmitting}>
                Create
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="border-t border-border p-2">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/10"
              onClick={() => {
                setIsOpen(false);
                onManagePartitionsClick();
              }}
            >
              <Settings2 className="size-3.5" />
              {DOC_MANAGE_PARTITIONS_BUTTON_LABEL}
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
```

Note: `handleSubmit`'s error path returns without closing the popover or clearing the input, matching `AddDocPartitionControl`'s current behavior of staying expanded on failure.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/components/documents/partitions-manage-popover.test.tsx`
Expected: PASS (all cases)

- [ ] **Step 6: Commit**

```bash
git add src/components/documents/partitions-manage-popover.tsx src/components/documents/partitions-manage-popover.test.tsx src/lib/constants/documents.ts
git commit -m "feat: add PartitionsManagePopover combining add + manage partition actions"
```

---

### Task 2: Wire `PartitionsManagePopover` into `DocumentsPageClient`, remove the old control

**Files:**
- Modify: `src/components/documents/documents-page-client.tsx:1-138`
- Modify: `src/components/documents/documents-page-client.test.tsx`
- Delete: `src/components/documents/add-doc-partition-control.tsx`
- Delete: `src/components/documents/add-doc-partition-control.test.tsx`

**Interfaces:**
- Consumes: `PartitionsManagePopover` from Task 1 (`editable`, `isAdmin`, `onCreated`, `onManagePartitionsClick` props as defined above).
- Produces: nothing new — `DocumentsPageClient`'s own exported signature is unchanged.

- [ ] **Step 1: Confirm no other references to the file being deleted**

Run: `git grep -n "AddDocPartitionControl"`
Expected: only matches inside `add-doc-partition-control.tsx` / `.test.tsx` themselves and `documents-page-client.tsx` (to be edited in this task). If any other file references it, stop and re-check the plan before proceeding.

- [ ] **Step 2: Update `documents-page-client.tsx` imports**

In `src/components/documents/documents-page-client.tsx`, replace:

```tsx
import { Button } from "@/components/ui/button";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import { AddDocPartitionControl } from "./add-doc-partition-control";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { DocumentStatusSummary } from "./document-status-summary";
import { computePartitionStatusCounts } from "@/lib/documents/partition-status-counts";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";
import { DOC_MANAGE_PARTITIONS_BUTTON_LABEL, DOC_MANAGE_PARTITIONS_DIALOG_TITLE } from "@/lib/constants/documents";
```

with:

```tsx
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import { PartitionsManagePopover } from "./partitions-manage-popover";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { DocumentStatusSummary } from "./document-status-summary";
import { computePartitionStatusCounts } from "@/lib/documents/partition-status-counts";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";
import { DOC_MANAGE_PARTITIONS_DIALOG_TITLE } from "@/lib/constants/documents";
```

(`Button` is dropped because the standalone "Manage Partitions" `Button` is removed; `DOC_MANAGE_PARTITIONS_BUTTON_LABEL` is dropped from this file's imports because it's now only used inside `PartitionsManagePopover`.)

- [ ] **Step 3: Replace the two sidebar controls with the popover**

Replace:

```tsx
        {editable && <AddDocPartitionControl onCreated={handlePartitionCreated} />}
        {isAdmin && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsManagePartitionsDialogOpen(true)}
          >
            {DOC_MANAGE_PARTITIONS_BUTTON_LABEL}
          </Button>
        )}
```

with:

```tsx
        <PartitionsManagePopover
          editable={editable}
          isAdmin={isAdmin}
          onCreated={handlePartitionCreated}
          onManagePartitionsClick={() => setIsManagePartitionsDialogOpen(true)}
        />
```

No other part of `documents-page-client.tsx` changes: `handlePartitionCreated`, `handlePartitionDeleted`, `isManagePartitionsDialogOpen` state, and the `ManageEntitiesDialog` block all stay exactly as they are today.

- [ ] **Step 4: Delete the old component and its test**

```bash
git rm src/components/documents/add-doc-partition-control.tsx src/components/documents/add-doc-partition-control.test.tsx
```

- [ ] **Step 5: Update `documents-page-client.test.tsx` queries for the new trigger label**

The existing tests query `getByRole("button", { name: /add partition/i })`, which will no longer match (new trigger text is `+ Partition`). Update these two tests (currently at lines 105-115):

```tsx
  it("renders the Add Partition control when editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("does not render the Add Partition control when not editable and not admin", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable={false} isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /partition/i })).not.toBeInTheDocument();
  });
```

The "Manage Partitions" tests (currently lines 149-170) query `getByRole("button", { name: /manage partitions/i })` directly, which no longer exists as a top-level button — it is now inside the popover. Update them to open the popover first:

```tsx
  it("renders the partitions trigger when isAdmin is true, even if not editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable={false} isAdmin />);

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("does not render the Manage Partitions action when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByRole("button", { name: /manage partitions/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Partitions dialog listing every partition by name", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(screen.getByText("Manage partitions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete vehicle documents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete dsc/i })).toBeInTheDocument();
  });

  it("reassigns the active tab to the first remaining partition after deleting the currently active one", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    // "Vehicle Documents" (partitions[0]) is active by default (see "defaults to showing the first partition's table").
    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));
    await user.click(screen.getByRole("button", { name: /delete vehicle documents/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    expect(await screen.findByText("Director A")).toBeInTheDocument();
  });
```

Replace the full block from the original `"renders the Add Partition control when editable"` test (line 105) through the end of `"reassigns the active tab..."` test (line 182) with the six tests above (the two Add-Partition tests, then the four Manage-Partitions related tests). Leave every other test in the file untouched.

- [ ] **Step 6: Run the full documents test suite**

Run: `npx vitest run src/components/documents`
Expected: PASS — all tests in `documents-page-client.test.tsx`, `partitions-manage-popover.test.tsx`, and every other existing documents test pass. No references to the deleted `add-doc-partition-control.test.tsx` remain (file no longer exists, so it won't run).

- [ ] **Step 7: Run the full project test suite**

Run: `npx vitest run`
Expected: PASS — confirms nothing outside `src/components/documents` referenced the deleted component.

- [ ] **Step 8: Commit**

```bash
git add src/components/documents/documents-page-client.tsx src/components/documents/documents-page-client.test.tsx
git commit -m "feat: merge Add Partition and Manage Partitions into one popover trigger"
```

---

### Task 3: Manual verification in the running app

**Files:** none (verification only)

- [ ] **Step 1: Start the dev server**

Run: `npm run dev` (background)

- [ ] **Step 2: Verify in the browser**

Navigate to the Documents tab as an editable, non-admin user (or whatever role toggle the app uses locally):
- Confirm the sidebar shows a single `+ Partition` trigger below the partition list, not two rows.
- Click it, confirm the inline add-partition form appears, add a test partition, confirm it appears in the list and becomes the active tab.
- If testing as admin: confirm the popover also shows a `Manage Partitions` action at the bottom, and clicking it opens the existing manage/delete dialog unchanged.
- Confirm that for a non-editable, non-admin view, no trigger renders at all.

- [ ] **Step 3: Stop the dev server**

Report back what was observed before ending the task.

---

## Self-Review Notes

- **Spec coverage:** Trigger consolidation ✅ (Task 1/2), add-partition inline form preserved ✅ (Task 1), manage-partitions footer action preserved, dialog ownership unchanged ✅ (Task 2), constants added/reused per spec section 5 ✅ (Task 1 Step 1), old component + test deleted per spec section 4 ✅ (Task 2 Step 4), page-client tests updated per spec section 6 ✅ (Task 2 Step 5), out-of-scope items (ManageEntitiesDialog behavior, addDocPartition logic, no shared generic popover) left untouched ✅.
- **Placeholder scan:** none found — every step has literal code/commands.
- **Type consistency:** `PartitionsManagePopoverProps` (`editable`, `isAdmin`, `onCreated`, `onManagePartitionsClick`) is defined once in Task 1 and consumed identically in Task 2's JSX; `onCreated` matches `handlePartitionCreated(partitionId: string)`'s existing signature in `documents-page-client.tsx`.
