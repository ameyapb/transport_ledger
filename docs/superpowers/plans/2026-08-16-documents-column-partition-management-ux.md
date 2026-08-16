# Documents Tab: Column & Partition Management UX Implementation Plan

> **Status: Complete.** Both phases implemented, full test suite passing (631 tests), `tsc --noEmit` clean, and manually verified in a real browser session (Columns popover hide/show, Manage Columns add+delete, Manage Partitions create+delete with active-tab reassignment) logged in as `admin@transportledger.test`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the always-visible per-column/per-partition trash icons in Documents with two purpose-built surfaces: a non-destructive "Columns" visibility popover (everyday, any editable role) and admin-only "Manage Columns" / "Manage Partitions" dialogs where soft-delete actually happens.

**Architecture:** Two independent additions plus one removal, matching the spec's two-surface split:
1. A `DocColumnVisibilityPopover` client component holding per-partition visible-column state in `localStorage` (mirroring `ColumnVisibilityPopover` from Entries), consumed by `DocumentsTable` to filter which `DocColumn`s render.
2. A shared `ManageEntitiesDialog` component (parameterized by entity label, list of `{id, label}` rows, and a delete action) rendering a scrollable list with a trash icon per row that opens the existing `ConfirmDeleteDialog`. Two thin wrapper usages: "Manage Columns" (in `documents-table-toolbar.tsx`) and "Manage Partitions" (in `documents-page-client.tsx`).
3. Removal of `DeleteDocColumnButton`'s header-icon usage in `documents-table.tsx` and `DeleteDocPartitionButton`'s rail-icon usage in `documents-page-client.tsx` — the underlying components/actions are reused unchanged inside the new dialogs, only their call sites move.

**Tech Stack:** Next.js App Router, React, TypeScript, shadcn/ui (`Popover`, `Dialog`, `Checkbox`, `Button`), Tailwind, Vitest + Testing Library, existing `useLocalStorageState` hook.

## Global Constraints

- Soft-delete only; `deleteDocColumn` / `deleteDocPartition` server actions are unchanged (signature, behavior, tests) — only their UI entry point moves (spec "What doesn't change").
- `ConfirmDeleteDialog` is reused as-is by both new dialogs, unchanged.
- No batch delete — one column/partition deleted per confirm round-trip (spec "Manage Columns Dialog").
- No column/partition reordering affordance ships in this pass (spec "Manage Columns Dialog").
- No new libraries/dependencies without asking first (CLAUDE.md).
- No magic strings — every label/placeholder/storage-key literal goes in a named constant (CLAUDE.md).
- Every new module/component gets a test in the same change; full suite must pass before any task is considered done (CLAUDE.md Testing).
- Role gating: "Columns" popover is gated on `editable` only (matches current toolbar gating, not a new gate). "Manage Columns" / "Manage Partitions" buttons are gated on `isAdmin` (same check `deleteDocColumn`/`deleteDocPartition` already enforce server-side).
- Storage key for column visibility is namespaced per partition: `docs-visible-columns:{partitionId}`. Default: all columns visible.

---

## Phase A: Columns Visibility Popover (non-destructive, additive)

Ships a working "Columns" popover that hides/shows columns in `DocumentsTable`, backed by per-partition `localStorage` state. No deletion, no admin gating beyond existing `editable` gate. Fully independent of Phase B — can ship and be tested on its own.

### Task A1: Add Documents-specific constants for the visibility popover

**Files:**
- Modify: `src/lib/constants/documents.ts`

**Interfaces:**
- Produces: `DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX`, `DOC_COLUMNS_POPOVER_TRIGGER_LABEL`, `DOC_COLUMNS_POPOVER_TITLE`, `DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL` — consumed by Task A2's `DocColumnVisibilityPopover` and Task A3's `DocumentsTable` filtering logic.

- [x] **Step 1: Add the constants**

Append to `src/lib/constants/documents.ts`:

```typescript
export const DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX = "docs-visible-columns";
export const DOC_COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
export const DOC_COLUMNS_POPOVER_TITLE = "Visible columns";
export const DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL = "Select all";
```

- [x] **Step 2: Commit**

```bash
git add src/lib/constants/documents.ts
git commit -m "feat: add constants for Documents column visibility popover"
```

---

### Task A2: Build `DocColumnVisibilityPopover`

**Files:**
- Create: `src/components/documents/doc-column-visibility-popover.tsx`
- Test: `src/components/documents/doc-column-visibility-popover.test.tsx`

**Interfaces:**
- Consumes: `useLocalStorageState<T>(key, defaultValue)` from `src/lib/hooks/use-local-storage-state.ts` (signature: `[T, (value: T | ((current: T) => T)) => void]`); `DocColumn` type from `src/lib/supabase/queries/documents.ts` (`{ id, key, label, type, sortOrder }`); constants from Task A1.
- Produces: `DocColumnVisibilityPopover` component with props `{ partitionId: string; columns: DocColumn[]; visibleColumnKeys: string[]; onVisibleColumnKeysChange: (keys: string[]) => void }` — consumed by Task A3's `DocumentsTableToolbar`. Note: this component does NOT own the localStorage read itself — the parent (`DocumentsTable`, Task A3) owns the `useLocalStorageState` call and passes `visibleColumnKeys`/`onVisibleColumnKeysChange` down, so the single source of truth for "what's visible" lives in one place and both the popover and the table body read the same value.

- [x] **Step 1: Write the failing test**

Create `src/components/documents/doc-column-visibility-popover.test.tsx`:

```typescript
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const columns: DocColumn[] = [
  { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
  { id: "c2", key: "name", label: "Name", type: "text", sortOrder: 2 },
  { id: "c3", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 3 },
];

describe("DocColumnVisibilityPopover", () => {
  it("renders a Columns trigger button", () => {
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });

  it("lists every column with a checked checkbox when all are visible", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.getByRole("checkbox", { name: "SR" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Name" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Expiry Date" })).toBeChecked();
  });

  it("unchecking a column calls onVisibleColumnKeysChange without that key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate"]);
  });

  it("checking a hidden column calls onVisibleColumnKeysChange with that key added", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate", "name"]);
  });

  it("Select all calls onVisibleColumnKeysChange with every column key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /select all/i }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "name", "expiryDate"]);
  });

  it("does not render a Clear all control", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.queryByRole("button", { name: /clear all/i })).not.toBeInTheDocument();
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/documents/doc-column-visibility-popover.test.tsx`
Expected: FAIL — module `./doc-column-visibility-popover` does not exist.

- [x] **Step 3: Write the implementation**

Create `src/components/documents/doc-column-visibility-popover.tsx`:

```typescript
"use client";

import { Columns3 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL,
  DOC_COLUMNS_POPOVER_TITLE,
  DOC_COLUMNS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

type DocColumnVisibilityPopoverProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
};

export function DocColumnVisibilityPopover({
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: DocColumnVisibilityPopoverProps) {
  function toggleColumn(key: string, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Columns3 className="size-3.5" />
          {DOC_COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-border px-3 py-2.5">
          <span className="text-[13px] font-semibold">{DOC_COLUMNS_POPOVER_TITLE}</span>
          <button
            type="button"
            className="text-[11px] font-semibold text-primary hover:underline"
            onClick={() => onVisibleColumnKeysChange(columns.map((column) => column.key))}
          >
            {DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL}
          </button>
        </div>
        <div className="max-h-[22rem] overflow-y-auto px-3 py-2">
          {columns.map((column) => (
            <label
              key={column.id}
              className="flex items-center gap-2 px-1 py-1.5 text-[12px] transition-colors hover:bg-accent"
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

- [x] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/documents/doc-column-visibility-popover.test.tsx`
Expected: PASS (all 6 tests)

- [x] **Step 5: Commit**

```bash
git add src/components/documents/doc-column-visibility-popover.tsx src/components/documents/doc-column-visibility-popover.test.tsx
git commit -m "feat: add DocColumnVisibilityPopover component"
```

---

### Task A3: Wire visibility state into `DocumentsTable` and the toolbar

**Files:**
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table-toolbar.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`
- Modify: `src/components/documents/documents-table-toolbar.test.tsx`

**Interfaces:**
- Consumes: `useLocalStorageState` (Task A2's dependency), `DocColumnVisibilityPopover` (Task A2), `DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX` (Task A1).
- Produces: `DocumentsTableToolbar` gains a new required prop `columns: DocColumn[]` plus `visibleColumnKeys: string[]` and `onVisibleColumnKeysChange: (keys: string[]) => void` (passed through to `DocColumnVisibilityPopover`) — `DocumentsTable` becomes the owner of the `useLocalStorageState` call and filters `partition.columns` before rendering headers/cells.

- [x] **Step 1: Write the failing tests**

Add to `src/components/documents/documents-table.test.tsx` (after the existing `describe` block's last test, same file, same `dscPartition` fixture):

```typescript
  it("renders a Columns visibility trigger when editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });

  it("hides a column's header and cells after unchecking it in the Columns popover", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(screen.queryByRole("columnheader", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.queryByText("Director A")).not.toBeInTheDocument();
  });
```

Add to `src/components/documents/documents-table-toolbar.test.tsx`, updating the render calls to pass the new required props (`columns`, `visibleColumnKeys`, `onVisibleColumnKeysChange`) since `columns` is now required:

```typescript
const columns = [
  { id: "c1", key: "srNo", label: "SR", type: "text" as const, sortOrder: 1 },
];
```

Update every `render(<DocumentsTableToolbar partitionId="p1" />)` call in that file to:

```typescript
render(
  <DocumentsTableToolbar
    partitionId="p1"
    columns={columns}
    visibleColumnKeys={["srNo"]}
    onVisibleColumnKeysChange={vi.fn()}
  />,
);
```

And add one new test to the same file:

```typescript
  it("renders the Columns visibility popover trigger", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/documents-table.test.tsx src/components/documents/documents-table-toolbar.test.tsx`
Expected: FAIL — no "Columns" button rendered yet, and `DocumentsTableToolbar` doesn't accept the new props.

- [x] **Step 3: Update `DocumentsTableToolbar` to accept and forward visibility props**

In `src/components/documents/documents-table-toolbar.tsx`, add the import and extend the props type and JSX:

```typescript
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import type { DocColumn } from "@/lib/supabase/queries/documents";
```

Change the props type:

```typescript
type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: DocumentsTableToolbarProps) {
```

Add the popover into the returned JSX, right after the existing `+ Add Row` button (before the `+ Add Column` block):

```tsx
      <DocColumnVisibilityPopover
        partitionId={partitionId}
        columns={columns}
        visibleColumnKeys={visibleColumnKeys}
        onVisibleColumnKeysChange={onVisibleColumnKeysChange}
      />
```

- [x] **Step 4: Update `DocumentsTable` to own visibility state and filter columns**

In `src/components/documents/documents-table.tsx`, add imports:

```typescript
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX } from "@/lib/constants/documents";
```

Inside `DocumentsTable`, right after `const hasAgeColumn = partition.ageColumn !== null;`, add:

```typescript
  const allColumnKeys = partition.columns.map((column) => column.key);
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<string[]>(
    `${DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX}:${partition.id}`,
    allColumnKeys,
  );
  const visibleColumns = partition.columns.filter((column) => visibleColumnKeys.includes(column.key));
```

Replace every use of `partition.columns` in the render body (the header `.map` and the row-cell `.map`) with `visibleColumns`, and update `resolveRowLabel`/`resolveRowSeverity`/`hasAgeColumn` firstTextColumn lookups only where they iterate `partition.columns` for rendering — leave `resolveRowLabel` and `resolveRowSeverity` themselves reading from `partition.columns` (they determine row label/severity from full data, not the visible subset; hiding a column must not change severity or row-label logic). Only the two render-time `.map()` calls (header row and body row cells) switch from `partition.columns` to `visibleColumns`.

Update the `DocumentsTableToolbar` usage to pass the new props:

```tsx
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
        />
      )}
```

Note: the `DocColumnVisibilityPopover` (and thus the "Columns" button) only renders when `editable` is true, since it lives inside `DocumentsTableToolbar` which is itself gated on `editable` — matching the spec's "rendered only when `editable` is true, matching current toolbar visibility."

- [x] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/documents-table.test.tsx src/components/documents/documents-table-toolbar.test.tsx`
Expected: PASS (all tests, including pre-existing ones)

- [x] **Step 6: Run the full test suite**

Run: `npx vitest run`
Expected: PASS — no regressions elsewhere (e.g. `documents-page-client.test.tsx`, which renders `DocumentsTable` transitively, must still pass unchanged).

- [x] **Step 7: Commit**

```bash
git add src/components/documents/documents-table.tsx src/components/documents/documents-table-toolbar.tsx src/components/documents/documents-table.test.tsx src/components/documents/documents-table-toolbar.test.tsx
git commit -m "feat: wire per-partition column visibility into DocumentsTable"
```

---

## Phase B: Manage Columns / Manage Partitions dialogs (admin-only delete surfaces)

Builds the shared `ManageEntitiesDialog`, wires it into two admin-only toolbar/rail buttons, and removes the old always-visible trash icons from the table header and the partition rail. Depends on Phase A only in that both touch `documents-table-toolbar.tsx` — sequence Phase A first to avoid rebasing the toolbar twice.

### Task B1: Add constants for the Manage dialogs

**Files:**
- Modify: `src/lib/constants/documents.ts`

**Interfaces:**
- Produces: `DOC_MANAGE_COLUMNS_BUTTON_LABEL`, `DOC_MANAGE_PARTITIONS_BUTTON_LABEL`, `DOC_MANAGE_COLUMNS_DIALOG_TITLE`, `DOC_MANAGE_PARTITIONS_DIALOG_TITLE`, `DOC_MANAGE_DIALOG_CLOSE_LABEL`, `DOC_MANAGE_DIALOG_EMPTY_MESSAGE` — consumed by Task B2/B3.

- [x] **Step 1: Add the constants**

Append to `src/lib/constants/documents.ts`:

```typescript
export const DOC_MANAGE_COLUMNS_BUTTON_LABEL = "Manage Columns";
export const DOC_MANAGE_PARTITIONS_BUTTON_LABEL = "Manage Partitions";
export const DOC_MANAGE_COLUMNS_DIALOG_TITLE = "Manage columns";
export const DOC_MANAGE_PARTITIONS_DIALOG_TITLE = "Manage partitions";
export const DOC_MANAGE_DIALOG_CLOSE_LABEL = "Close";
export const DOC_MANAGE_DIALOG_EMPTY_MESSAGE = "Nothing to manage yet.";
```

- [x] **Step 2: Commit**

```bash
git add src/lib/constants/documents.ts
git commit -m "feat: add constants for Manage Columns/Partitions dialogs"
```

---

### Task B2: Build the shared `ManageEntitiesDialog`

**Files:**
- Create: `src/components/documents/manage-entities-dialog.tsx`
- Test: `src/components/documents/manage-entities-dialog.test.tsx`

**Interfaces:**
- Consumes: `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogFooter` from `src/components/ui/dialog.tsx`; `Button` from `src/components/ui/button.tsx`; `ConfirmDeleteDialog` from `src/components/shared/confirm-delete-dialog.tsx` (props `{ open, onOpenChange, onConfirm, description }`); `DOC_MANAGE_DIALOG_CLOSE_LABEL`, `DOC_MANAGE_DIALOG_EMPTY_MESSAGE` from Task B1.
- Produces: `ManageEntitiesDialog` component, generic over an entity shape `{ id: string; label: string; meta?: string }`, with props:
  ```typescript
  type ManageEntitiesDialogProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    entities: { id: string; label: string; meta?: string }[];
    entityNoun: string; // e.g. "column" or "partition", used in delete confirmation description
    onDelete: (id: string) => Promise<{ success: true } | { success: false; error: string }>;
    onDeleted?: (id: string) => void; // optional callback after a successful delete, e.g. active-tab reassignment
  };
  ```
  Consumed by Task B3 (`ManageColumnsButton`) and Task B4 (`ManagePartitionsButton`).

- [x] **Step 1: Write the failing test**

Create `src/components/documents/manage-entities-dialog.test.tsx`:

```typescript
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ManageEntitiesDialog } from "./manage-entities-dialog";

const entities = [
  { id: "c1", label: "SR", meta: "text" },
  { id: "c2", label: "Expiry Date", meta: "date" },
];

describe("ManageEntitiesDialog", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists every entity by label with its meta tag", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText("SR")).toBeInTheDocument();
    expect(screen.getByText("text")).toBeInTheDocument();
    expect(screen.getByText("Expiry Date")).toBeInTheDocument();
    expect(screen.getByText("date")).toBeInTheDocument();
  });

  it("shows the empty message when there are no entities", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={[]}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByText(/nothing to manage yet/i)).toBeInTheDocument();
  });

  it("opens a confirmation dialog before deleting a row, without calling onDelete yet", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));

    expect(screen.getByText(/delete "sr"/i)).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("calls onDelete and onDeleted with the entity id on confirm", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
        onDeleted={onDeleted}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("c1"));
    expect(onDeleted).toHaveBeenCalledWith("c1");
  });

  it("does not call onDeleted when the delete action fails", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn().mockResolvedValue({ success: false, error: "boom" });
    const onDeleted = vi.fn();
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={onDelete}
        onDeleted={onDeleted}
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete sr/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(onDelete).toHaveBeenCalled());
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("renders a single Close button and no separate save step", () => {
    render(
      <ManageEntitiesDialog
        open
        onOpenChange={vi.fn()}
        title="Manage columns"
        entities={entities}
        entityNoun="column"
        onDelete={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /^close$/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /save/i })).not.toBeInTheDocument();
  });
});
```

- [x] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/documents/manage-entities-dialog.test.tsx`
Expected: FAIL — module does not exist.

- [x] **Step 3: Write the implementation**

Create `src/components/documents/manage-entities-dialog.tsx`:

```typescript
"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { DOC_MANAGE_DIALOG_CLOSE_LABEL, DOC_MANAGE_DIALOG_EMPTY_MESSAGE } from "@/lib/constants/documents";

type ManageEntitiesDialogEntity = {
  id: string;
  label: string;
  meta?: string;
};

type ManageEntitiesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  entities: ManageEntitiesDialogEntity[];
  entityNoun: string;
  onDelete: (id: string) => Promise<{ success: true } | { success: false; error: string }>;
  onDeleted?: (id: string) => void;
};

export function ManageEntitiesDialog({
  open,
  onOpenChange,
  title,
  entities,
  entityNoun,
  onDelete,
  onDeleted,
}: ManageEntitiesDialogProps) {
  const router = useRouter();
  const [pendingDeleteEntity, setPendingDeleteEntity] = useState<ManageEntitiesDialogEntity | null>(null);

  async function handleConfirmDelete() {
    if (!pendingDeleteEntity) return;
    const entity = pendingDeleteEntity;
    const result = await onDelete(entity.id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`${entity.label} deleted`);
    onDeleted?.(entity.id);
    router.refresh();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[22rem] overflow-y-auto">
            {entities.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-muted-foreground">{DOC_MANAGE_DIALOG_EMPTY_MESSAGE}</p>
            ) : (
              entities.map((entity) => (
                <div
                  key={entity.id}
                  className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[13px]">{entity.label}</span>
                    {entity.meta && (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground uppercase">
                        {entity.meta}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${entity.label}`}
                    onClick={() => setPendingDeleteEntity(entity)}
                    className="flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {DOC_MANAGE_DIALOG_CLOSE_LABEL}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDeleteDialog
        open={pendingDeleteEntity !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingDeleteEntity(null);
        }}
        onConfirm={handleConfirmDelete}
        description={
          pendingDeleteEntity
            ? `Delete "${pendingDeleteEntity.label}"? This ${entityNoun} will be soft-deleted; existing data is kept but hidden.`
            : ""
        }
      />
    </>
  );
}
```

- [x] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/documents/manage-entities-dialog.test.tsx`
Expected: PASS (all 6 tests). Note: `useRouter` and `sonner` are not mocked in this test file — if the test run fails because of missing mocks, add the same `vi.mock("next/navigation", ...)` and `vi.mock("sonner", ...)` blocks used in `delete-doc-column-button.test.tsx` to the top of this test file, matching that file's mock shape exactly.

- [x] **Step 5: Commit**

```bash
git add src/components/documents/manage-entities-dialog.tsx src/components/documents/manage-entities-dialog.test.tsx
git commit -m "feat: add shared ManageEntitiesDialog component"
```

---

### Task B3: Wire "Manage Columns" into the toolbar, remove the header trash icon

**Files:**
- Modify: `src/components/documents/documents-table-toolbar.tsx`
- Modify: `src/components/documents/documents-table-toolbar.test.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`
- Delete usage only (component file stays, still used by `ManageEntitiesDialog`'s pattern is separate — do NOT delete `delete-doc-column-button.tsx` itself, see Step 5 note)

**Interfaces:**
- Consumes: `ManageEntitiesDialog` (Task B2), `deleteDocColumn` from `src/lib/actions/delete-doc-column.ts` (existing, signature `({ columnId: string }) => Promise<{ success: true } | { success: false; error: string }>`), `DOC_MANAGE_COLUMNS_BUTTON_LABEL`, `DOC_MANAGE_COLUMNS_DIALOG_TITLE` (Task B1).
- Produces: `DocumentsTableToolbar` gains one more required prop `isAdmin: boolean` (to gate the new button) — `DocumentsTable` passes its own `isAdmin` prop through.

- [x] **Step 1: Write the failing tests**

Add to `src/components/documents/documents-table-toolbar.test.tsx`. First add the mock for the delete action near the top, alongside the existing `vi.mock` calls:

```typescript
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: vi.fn().mockResolvedValue({ success: true }),
}));
```

Update every render call to also pass `isAdmin` (default `false` unless the test needs it true), then add:

```typescript
  it("does not render the Manage Columns button when isAdmin is false", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Columns dialog listing the current columns when isAdmin is true", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
      />,
    );

    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(screen.getByText("Manage columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete sr/i })).toBeInTheDocument();
  });
```

Update `src/components/documents/documents-table.test.tsx`: remove the two existing tests `"renders a delete-column button per column header when isAdmin is true"` and `"does not render delete-column buttons when isAdmin is false"` (these assert the old header-icon behavior being removed), and add:

```typescript
  it("does not render a delete icon in column headers, even when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.queryByRole("button", { name: /^delete (sr|name|expiry date)$/i })).not.toBeInTheDocument();
  });

  it("renders the Manage Columns button in the toolbar when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.getByRole("button", { name: /manage columns/i })).toBeInTheDocument();
  });

  it("does not render the Manage Columns button when isAdmin is false", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx src/components/documents/documents-table.test.tsx`
Expected: FAIL — no Manage Columns button yet; old header-icon tests currently still pass (they'll be removed as part of this task, not left failing).

- [x] **Step 3: Update `DocumentsTableToolbar`**

In `src/components/documents/documents-table-toolbar.tsx`, add imports:

```typescript
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";
import { DOC_MANAGE_COLUMNS_BUTTON_LABEL, DOC_MANAGE_COLUMNS_DIALOG_TITLE } from "@/lib/constants/documents";
```

Extend the props type and destructure:

```typescript
type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
}: DocumentsTableToolbarProps) {
```

Add local state for the dialog, right after the existing `useState` declarations:

```typescript
  const [isManageColumnsDialogOpen, setIsManageColumnsDialogOpen] = useState(false);
```

Add the button into the JSX, right after the `DocColumnVisibilityPopover` added in Task A3:

```tsx
      {isAdmin && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setIsManageColumnsDialogOpen(true)}>
          {DOC_MANAGE_COLUMNS_BUTTON_LABEL}
        </Button>
      )}
```

And add the dialog itself at the end of the returned JSX, as a sibling of the toolbar's outer `<div>` (use a fragment `<>...</>` wrapping the existing `<div>` and the new dialog):

```tsx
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
```

- [x] **Step 4: Remove the header trash icon from `DocumentsTable`**

In `src/components/documents/documents-table.tsx`:

Remove the import: `import { DeleteDocColumnButton } from "./delete-doc-column-button";`

Replace the header cell's inner JSX from:

```tsx
                  <div className="flex items-center justify-between gap-2">
                    <span>{column.label}</span>
                    {isAdmin && <DeleteDocColumnButton columnId={column.id} columnLabel={column.label} />}
                  </div>
```

to:

```tsx
                  {column.label}
```

Check whether the trailing `isAdmin`-gated `TableHead` (the one with `<span className="sr-only">Actions</span>`) is still needed: it is — it's the header cell for the per-row `DeleteDocRowButton` column, which is explicitly out of scope and unchanged per the spec ("What doesn't change"). Leave it as-is.

Update the `DocumentsTableToolbar` usage to pass `isAdmin`:

```tsx
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
          isAdmin={isAdmin}
        />
      )}
```

- [x] **Step 5: Confirm `DeleteDocColumnButton` is now unused, and delete it**

Grep the repo for `DeleteDocColumnButton` usages outside its own file and test file:

Run: `grep -rn "DeleteDocColumnButton" src --include=*.tsx --include=*.ts`

Expected: only `delete-doc-column-button.tsx` (definition) and `delete-doc-column-button.test.tsx` (its own test) remain. If so, delete both files — the component's only consumer was the header icon just removed, and `ManageEntitiesDialog` reimplements the same trash-icon-plus-`ConfirmDeleteDialog` pattern generically, so this is genuinely dead code, not a case to keep "just in case" (CLAUDE.md: "Get rid of dead code as soon as you see it"). If any other usage turns up, stop and do not delete — surface it instead.

```bash
git rm src/components/documents/delete-doc-column-button.tsx src/components/documents/delete-doc-column-button.test.tsx
```

- [x] **Step 6: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx src/components/documents/documents-table.test.tsx`
Expected: PASS

- [x] **Step 7: Run the full test suite**

Run: `npx vitest run`
Expected: PASS, zero references to the deleted component remain anywhere (also grep `docs/` for stray mentions per CLAUDE.md's rename/delete policy):

Run: `grep -rn "delete-doc-column-button\|DeleteDocColumnButton" . --include=*.md --include=*.ts --include=*.tsx -l`
Expected: no matches (or only this plan file and the design spec, which document history and are fine to leave).

- [x] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: move column delete into Manage Columns dialog, remove header trash icon"
```

---

### Task B4: Wire "Manage Partitions" into the rail, remove the rail trash icon

**Files:**
- Modify: `src/components/documents/documents-page-client.tsx`
- Modify: `src/components/documents/documents-page-client.test.tsx`

**Interfaces:**
- Consumes: `ManageEntitiesDialog` (Task B2), `deleteDocPartition` from `src/lib/actions/delete-doc-partition.ts` (existing, signature `({ partitionId: string }) => Promise<{ success: true } | { success: false; error: string }>`), `DOC_MANAGE_PARTITIONS_BUTTON_LABEL`, `DOC_MANAGE_PARTITIONS_DIALOG_TITLE` (Task B1), existing `handlePartitionDeleted(deletedPartitionId: string)` in `documents-page-client.tsx` (unchanged signature, now invoked from `ManageEntitiesDialog`'s `onDeleted` callback instead of `DeleteDocPartitionButton`'s `onDeleted` prop).

- [x] **Step 1: Write the failing tests**

Modify `src/components/documents/documents-page-client.test.tsx`. Add the delete-partition action mock is already present; add:

```typescript
  it("does not render a delete icon on rail items, even when isAdmin is true", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    expect(screen.queryByRole("button", { name: /delete vehicle documents/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete dsc/i })).not.toBeInTheDocument();
  });

  it("renders the Manage Partitions button when isAdmin is true", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    expect(screen.getByRole("button", { name: /manage partitions/i })).toBeInTheDocument();
  });

  it("does not render the Manage Partitions button when isAdmin is false", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /manage partitions/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Partitions dialog listing every partition by name", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(screen.getByText("Manage partitions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete vehicle documents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete dsc/i })).toBeInTheDocument();
  });
```

Update the existing test `"reassigns the active tab to the first remaining partition after deleting the currently active one"` to go through the new dialog entry point instead of the removed inline rail button:

```typescript
  it("reassigns the active tab to the first remaining partition after deleting the currently active one", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    // "Vehicle Documents" (partitions[0]) is active by default (see "defaults to showing the first partition's table").
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));
    await user.click(screen.getByRole("button", { name: /delete vehicle documents/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    expect(await screen.findByDisplayValue("Director A")).toBeInTheDocument();
  });
```

Remove the two now-obsolete tests: `"renders a delete-partition button per rail item when isAdmin is true"` and `"does not render delete-partition buttons when isAdmin is false"` (superseded by the two new Manage Partitions button tests above).

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/documents-page-client.test.tsx`
Expected: FAIL — no Manage Partitions button yet, rail still shows old icon.

- [x] **Step 3: Update `DocumentsPageClient`**

In `src/components/documents/documents-page-client.tsx`, replace the import:

```typescript
import { DeleteDocPartitionButton } from "./delete-doc-partition-button";
```

with:

```typescript
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";
import { DOC_MANAGE_PARTITIONS_BUTTON_LABEL, DOC_MANAGE_PARTITIONS_DIALOG_TITLE } from "@/lib/constants/documents";
import { Button } from "@/components/ui/button";
```

Add local state, right after the existing `activePartitionId` state:

```typescript
  const [isManagePartitionsDialogOpen, setIsManagePartitionsDialogOpen] = useState(false);
```

Remove the `isAdmin && <DeleteDocPartitionButton .../>` block from inside the `TabsTrigger`'s row-count pill area, so that block becomes just:

```tsx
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
                  </div>
```

Add the "Manage Partitions" button next to `AddDocPartitionControl` at the bottom of the rail column, and the dialog itself as a sibling. Replace:

```tsx
        {editable && <AddDocPartitionControl onCreated={handlePartitionCreated} />}
      </div>
```

with:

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
      </div>
      {isAdmin && (
        <ManageEntitiesDialog
          open={isManagePartitionsDialogOpen}
          onOpenChange={setIsManagePartitionsDialogOpen}
          title={DOC_MANAGE_PARTITIONS_DIALOG_TITLE}
          entities={partitions.map((partition) => ({ id: partition.id, label: partition.name }))}
          entityNoun="partition"
          onDelete={(partitionId) => deleteDocPartition({ partitionId })}
          onDeleted={handlePartitionDeleted}
        />
      )}
```

Note the `entities` map for partitions omits `meta` (partitions have no type tag, unlike columns) — `ManageEntitiesDialog`'s `meta` prop is optional exactly for this reason.

- [x] **Step 4: Confirm `DeleteDocPartitionButton` is now unused, and delete it**

Run: `grep -rn "DeleteDocPartitionButton" src --include=*.tsx --include=*.ts`

Expected: only `delete-doc-partition-button.tsx` (definition) and `delete-doc-partition-button.test.tsx` remain. If so:

```bash
git rm src/components/documents/delete-doc-partition-button.tsx src/components/documents/delete-doc-partition-button.test.tsx
```

If any other usage turns up, stop and do not delete — surface it instead.

- [x] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/documents-page-client.test.tsx`
Expected: PASS

- [x] **Step 6: Run the full test suite**

Run: `npx vitest run`
Expected: PASS, then confirm no stray references remain:

Run: `grep -rn "delete-doc-partition-button\|DeleteDocPartitionButton" . --include=*.md --include=*.ts --include=*.tsx -l`
Expected: no matches (or only this plan file and the design spec).

- [x] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: move partition delete into Manage Partitions dialog, remove rail trash icon"
```

---

## Post-implementation checklist (run once, after both phases)

- [x] Run `npx tsc --noEmit` (or the project's existing typecheck script) — confirm no type errors introduced by the new required props on `DocumentsTableToolbar`.
- [x] Run `npx vitest run` one final time — full suite green.
- [x] Manually smoke-test in the browser per CLAUDE.md's UI-change rule: open Documents as an editable non-admin user (Columns popover visible, hides/shows a column, no Manage buttons), then as an admin (both Manage buttons visible, delete a column and a partition via their dialogs, confirm the active-tab reassignment still fires on deleting the active partition).
- [x] Update `docs/implementation-roadmap.md` / relevant Phase 4 tracking doc if it lists the old always-visible-icon behavior as shipped, per CLAUDE.md's "keep docs updated in the same change" rule.
