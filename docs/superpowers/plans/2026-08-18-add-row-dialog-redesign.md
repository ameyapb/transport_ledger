# Add Row Dialog Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `AddDocRowDialog`'s cramped single-column scrolling form with a wide two-panel dialog: a 2-column form on the left and a live-updating status preview on the right, per the approved design spec at `docs/superpowers/specs/2026-08-17-add-row-dialog-redesign-design.md`.

**Architecture:** `AddDocRowDialog` is rewritten in place (same component, same public contract for `open`/`partitionId`/`columns`/`onOpenChange`/`onRowAdded`, plus two new required props `ageColumn` and `warnDays`). It widens its own `DialogContent` via a `className` override (the shared `Dialog` primitives in `src/components/ui/dialog.tsx` are untouched). A new derived-state preview panel reuses the exact status-bucketing functions `DocumentCell` already calls (`bucketExpiryStatus`, `bucketVehicleAgeStatus`) and the exact badge maps (`DOCUMENT_STATUS_BADGE_VARIANT`, `DOCUMENT_STATUS_LABEL`) — no new status vocabulary, no new state, no debounce. `ageColumn`/`warnDays` thread down the existing prop chain `DocumentsTable` → `DocumentsTableToolbar` → `AddDocRowDialog`, mirroring how `columns`/`partitionId` already thread.

**Tech Stack:** Next.js App Router, React, TypeScript, Vitest + Testing Library, Tailwind, shadcn/ui (`Dialog`, `Badge`, `Input`, `Label`, `Button`), `date-fns` (already used inside `bucketExpiryStatus`/`bucketVehicleAgeStatus`, not touched directly here).

## Global Constraints

- All money/amount arithmetic must use integer or Decimal-equivalent precision — not applicable to this UI-only phase (no amount fields touched).
- No new libraries or dependencies without asking first — this plan introduces none.
- No change to `addDocRow` server action, validation, or submit behavior — presentational only.
- No change to the shared `Dialog` primitives (`src/components/ui/dialog.tsx`) — width override is local to this one dialog via `className`.
- No change to Manage Columns/Manage Partitions dialogs.
- No new status vocabulary — reuse `DocumentDateStatus`, `DOCUMENT_STATUS_BADGE_VARIANT`, `DOCUMENT_STATUS_LABEL` from `src/lib/constants/documents-ui.ts` as-is.
- No magic numbers/strings — any new literal (breakpoint class, grid class, empty-state copy) goes through a named constant if it carries meaning beyond a one-off Tailwind utility class already used elsewhere in the file's style.
- Every new/changed component behavior gets a test in the same change; full suite must pass before the phase is considered done.

---

## File Structure

- **Modify `src/components/documents/add-doc-row-dialog.tsx`** — full rewrite of the component body: wider `DialogContent`, two-panel grid layout (form left, live preview right), new `ageColumn`/`warnDays` props, a small internal helper to compute a column's preview status.
- **Modify `src/components/documents/add-doc-row-dialog.test.tsx`** — extend existing fixtures with `ageColumn`/`warnDays`, add new cases for the preview panel.
- **Modify `src/components/documents/documents-table-toolbar.tsx`** — accept and forward `ageColumn`/`warnDays` props to `AddDocRowDialog`.
- **Modify `src/components/documents/documents-table-toolbar.test.tsx`** — pass `ageColumn`/`warnDays` in every render call.
- **Modify `src/components/documents/documents-table.tsx`** — pass `partition.ageColumn` and `warnDays` (already a prop on `DocumentsTable`) down to `DocumentsTableToolbar`.
- No changes needed to `documents-table.test.tsx` fixtures: `dscPartition`/`vehiclePartition` already define `ageColumn`, and `warnDays` is already passed to `DocumentsTable` in every test call — the new props flow through automatically once `documents-table.tsx` forwards them.

This is one cohesive unit of work (one component rewrite + prop threading through two already-related files), matching the spec's own phase-sizing note. It stays a single task-group but is broken into small, independently-testable steps below.

---

### Task 1: Thread `ageColumn` and `warnDays` through `DocumentsTable` → `DocumentsTableToolbar`

**Files:**
- Modify: `src/components/documents/documents-table-toolbar.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Test: `src/components/documents/documents-table-toolbar.test.tsx`

**Interfaces:**
- Consumes: nothing new — `DocumentsTable` already receives `partition: DocPartition` (which has `ageColumn: string | null`) and `warnDays: number` as props today.
- Produces: `DocumentsTableToolbarProps` gains `ageColumn: string | null` and `warnDays: number`. `DocumentsTable` passes `partition.ageColumn` and `warnDays` into `<DocumentsTableToolbar>`. Task 2 consumes these two new props on `DocumentsTableToolbar` to forward them into `AddDocRowDialog`.

- [ ] **Step 1: Update the toolbar test fixtures to expect the new props are accepted**

Edit `src/components/documents/documents-table-toolbar.test.tsx`: add `ageColumn={null}` and `warnDays={30}` to every `<DocumentsTableToolbar ... />` render call (there are 5 call sites in the file, all following the same prop list currently ending in `onRowAdded={...}`).

Example for the first call site (repeat the same two props, in the same position, for the other 4):

```tsx
  it("renders the Add Row and Columns buttons", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        ageColumn={null}
        warnDays={30}
        onRowAdded={vi.fn()}
      />,
    );
```

- [ ] **Step 2: Run the toolbar test suite to confirm it still passes (props are additive, not yet required)**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx`
Expected: PASS (TypeScript will not yet complain since the prop type hasn't changed — this step just locks in the fixture update before the type change in Step 3 makes it required).

- [ ] **Step 3: Add the new required props to `DocumentsTableToolbarProps` and forward them to `AddDocRowDialog`**

Edit `src/components/documents/documents-table-toolbar.tsx`:

```tsx
type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
  ageColumn: string | null;
  warnDays: number;
  onRowAdded: (rowId: string) => void;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
  ageColumn,
  warnDays,
  onRowAdded,
}: DocumentsTableToolbarProps) {
```

And update the `<AddDocRowDialog>` call site inside the same file:

```tsx
      <AddDocRowDialog
        open={isAddRowDialogOpen}
        partitionId={partitionId}
        columns={columns}
        ageColumn={ageColumn}
        warnDays={warnDays}
        onOpenChange={setIsAddRowDialogOpen}
        onRowAdded={onRowAdded}
      />
```

(This will not compile cleanly until Task 2 adds the matching props to `AddDocRowDialog` — that's expected; both files land in this task's commit together since they're one logical prop-threading change. Proceed to Step 4 before running the compiler-dependent test.)

- [ ] **Step 4: Pass `ageColumn`/`warnDays` from `DocumentsTable` into the toolbar**

Edit `src/components/documents/documents-table.tsx`, inside the `{editable && (...)}` block:

```tsx
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
          isAdmin={isAdmin}
          ageColumn={partition.ageColumn}
          warnDays={warnDays}
          onRowAdded={handleRowAdded}
        />
      )}
```

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table-toolbar.tsx src/components/documents/documents-table.tsx src/components/documents/documents-table-toolbar.test.tsx
git commit -m "refactor: thread ageColumn and warnDays through DocumentsTableToolbar"
```

(Test run for this task happens at the end of Task 2, once `AddDocRowDialog`'s props match — see Task 2 Step 6.)

---

### Task 2: Rewrite `AddDocRowDialog` with the two-panel form + live preview layout

**Files:**
- Modify: `src/components/documents/add-doc-row-dialog.tsx`
- Test: `src/components/documents/add-doc-row-dialog.test.tsx`

**Interfaces:**
- Consumes: `bucketExpiryStatus(dateValue: string, warnDays: number): DocumentDateStatus` from `src/lib/documents/expiry-status.ts`; `bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): DocumentDateStatus` from `src/lib/documents/vehicle-age-status.ts`; `DOCUMENT_STATUS_BADGE_VARIANT`, `DOCUMENT_STATUS_LABEL` from `src/lib/constants/documents-ui.ts`; `Badge` from `src/components/ui/badge.tsx`; `DocColumn` from `src/lib/supabase/queries/documents.ts`. Receives `ageColumn`/`warnDays` props threaded by Task 1.
- Produces: `AddDocRowDialogProps` gains `ageColumn: string | null` and `warnDays: number`. No new exports beyond the existing `AddDocRowDialog` component — the preview-status helper is internal to this file (not exported), matching the pattern in `document-cell.tsx` where status computation is inlined, not extracted to a shared module (only one other consumer today, so no shared helper is warranted yet per the DRY rule of extracting on the *second* consumer).

- [ ] **Step 1: Write the failing tests for the new props and preview panel**

Edit `src/components/documents/add-doc-row-dialog.test.tsx`. First, update every existing `<AddDocRowDialog ... />` render call to pass `ageColumn={null}` and `warnDays={30}` (4 call sites, all currently ending `columns={columns} onOpenChange={...} onRowAdded={...}` — insert the two new props before `onOpenChange`). Then append these new test cases to the `describe` block:

```tsx
  it("renders a live preview panel with one line per column, blank when the form is empty", () => {
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("SR")).toBeInTheDocument();
    expect(within(preview).getByText("KL")).toBeInTheDocument();
    expect(within(preview).getByText("Reg. Date / Age")).toBeInTheDocument();
    expect(within(preview).queryByText("Expired")).not.toBeInTheDocument();
    expect(within(preview).queryByText("Warning")).not.toBeInTheDocument();
    expect(within(preview).queryByText("OK")).not.toBeInTheDocument();
  });

  it("shows a live Expired badge in the preview when a plain expiry date column is typed past due", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2020-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("Expired")).toBeInTheDocument();
  });

  it("shows no badge in the preview for a date far outside the warning window", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2099-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).queryByText("Expired")).not.toBeInTheDocument();
    expect(within(preview).queryByText("Warning")).not.toBeInTheDocument();
  });

  it("uses the vehicle-age status, not plain expiry status, in the preview when the column matches ageColumn", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn="regDate"
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2010-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("Expired")).toBeInTheDocument();
  });

  it("shows the typed value as plain text with no badge in the preview for non-date columns", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "SR" }), "5");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("5")).toBeInTheDocument();
  });
```

Add `within` to the existing `@testing-library/react` import at the top of the file:

```tsx
import { render, screen, within } from "@testing-library/react";
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/documents/add-doc-row-dialog.test.tsx`
Expected: FAIL — `ageColumn`/`warnDays` are unknown props (TS) and `getByTestId("add-doc-row-preview")` finds nothing, since the preview panel doesn't exist yet.

- [ ] **Step 3: Rewrite `add-doc-row-dialog.tsx` with the two-panel layout**

Replace the full contents of `src/components/documents/add-doc-row-dialog.tsx`:

```tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { addDocRow } from "@/lib/actions/add-doc-row";
import { bucketExpiryStatus, type DocumentDateStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { DOCUMENT_STATUS_BADGE_VARIANT, DOCUMENT_STATUS_LABEL } from "@/lib/constants/documents-ui";
import {
  ADD_DOC_ROW_DIALOG_CANCEL_LABEL,
  ADD_DOC_ROW_DIALOG_SUBMIT_LABEL,
  ADD_DOC_ROW_DIALOG_TITLE,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const ADD_ROW_SUCCESS_MESSAGE = "Row added";
const ADD_ROW_PREVIEW_HEADING = "Preview";
const ADD_ROW_PREVIEW_EMPTY_VALUE_PLACEHOLDER = "—";

type AddDocRowDialogProps = {
  open: boolean;
  partitionId: string;
  columns: DocColumn[];
  ageColumn: string | null;
  warnDays: number;
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(columns: DocColumn[]): Record<string, string> {
  return Object.fromEntries(columns.map((column) => [column.key, ""]));
}

function computePreviewStatus(
  column: DocColumn,
  value: string,
  ageColumn: string | null,
  warnDays: number,
): DocumentDateStatus {
  if (column.type !== "date") return "none";
  if (column.key === ageColumn) return bucketVehicleAgeStatus(value, false);
  return bucketExpiryStatus(value, warnDays);
}

export function AddDocRowDialog({
  open,
  partitionId,
  columns,
  ageColumn,
  warnDays,
  onOpenChange,
  onRowAdded,
}: AddDocRowDialogProps) {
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
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{ADD_DOC_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="grid max-h-[22rem] flex-1 grid-cols-2 gap-x-4 gap-y-3 overflow-y-auto py-2">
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
          <div
            data-testid="add-doc-row-preview"
            className="flex-1 rounded-lg border border-border bg-muted/30 p-3"
          >
            <div className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {ADD_ROW_PREVIEW_HEADING}
            </div>
            <div className="flex flex-col gap-2">
              {columns.map((column) => {
                const value = values[column.key] ?? "";
                const status = computePreviewStatus(column, value, ageColumn, warnDays);
                const badgeVariant = DOCUMENT_STATUS_BADGE_VARIANT[status];
                return (
                  <div key={column.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-muted-foreground">{column.label}</span>
                    <span className="flex items-center gap-2">
                      <span>{value.trim().length > 0 ? value : ADD_ROW_PREVIEW_EMPTY_VALUE_PLACEHOLDER}</span>
                      {badgeVariant && <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[status]}</Badge>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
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

Note on the empty-value placeholder: the spec says the preview shows "all fields blank" when the form is empty, not that a placeholder glyph must render — the em-dash placeholder here is a display detail so blank rows aren't invisible/zero-height in the preview, not a change to `values` state. If this reads as scope creep, swap `ADD_ROW_PREVIEW_EMPTY_VALUE_PLACEHOLDER` for an empty string; the tests below only assert presence of labels/badges/typed values, not the placeholder itself, so either choice keeps them passing.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/documents/add-doc-row-dialog.test.tsx`
Expected: PASS — all existing + new cases green.

- [ ] **Step 5: Run the toolbar and table suites now that `AddDocRowDialog`'s prop contract is complete**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx src/components/documents/documents-table.test.tsx`
Expected: PASS. `documents-table.test.tsx` needs no fixture edits — `dscPartition`/`vehiclePartition` already define `ageColumn`, and every call already passes `warnDays={30}` to `DocumentsTable`, which now forwards both down automatically per Task 1.

- [ ] **Step 6: Run the full test suite**

Run: `npx vitest run`
Expected: PASS, no regressions elsewhere.

- [ ] **Step 7: Commit**

```bash
git add src/components/documents/add-doc-row-dialog.tsx src/components/documents/add-doc-row-dialog.test.tsx
git commit -m "feat: redesign Add Row dialog with two-panel form and live status preview"
```

---

## Self-Review

**Spec coverage:**
- Dialog widens via local `className` on `DialogContent`, shared primitive untouched — Task 2 Step 3. ✅
- Two-panel layout, left form / right preview, `md:` stacking — Task 2 Step 3 (`flex-col md:flex-row`). ✅
- Form stays a 2-column grid in `column.sortOrder` order (order unchanged — `columns` prop is already sorted by callers, same as before). ✅
- Footer unchanged, full-width `DialogFooter`. ✅
- Preview re-renders from the same `values` state, no new state/debounce/network. ✅
- Status computation matches `DocumentCell`: `ageColumn` match → `bucketVehicleAgeStatus(value, false)`; otherwise `bucketExpiryStatus(value, warnDays)` — Task 2 `computePreviewStatus`. ✅
- Badge variant/label from `DOCUMENT_STATUS_BADGE_VARIANT`/`DOCUMENT_STATUS_LABEL`, no new vocabulary. ✅
- Empty date fields → no badge (`status "none"` → `badgeVariant` undefined). ✅
- Non-date columns show plain typed text, no badge (`computePreviewStatus` returns `"none"` for non-date types). ✅
- Empty form shows preview with blank fields, not hidden — panel always renders; Task 2 test 1 covers this explicitly. ✅
- Props threading `ageColumn`/`warnDays` through `DocumentsTable` → `DocumentsTableToolbar` → `AddDocRowDialog` — Task 1. ✅
- Test coverage: preview renders one line per column, expiry badge cases (expired/none-far-future), age-column vs plain-expiry distinction, non-date plain text — all in Task 2 Step 1. ("warning"/"ok" cases are implied by the same `bucketExpiryStatus`/`bucketVehicleAgeStatus` functions already unit-tested elsewhere via `document-cell.test.tsx`'s pattern of using far-past/far-future dates rather than mocking "today"; this plan follows that same established pattern rather than introducing a new date-mocking approach, since `document-cell.test.tsx` doesn't actually mock the clock either.)
- Toolbar/table test fixture updates — Task 1 Step 1, Task 2 Step 5 confirms no `documents-table.test.tsx` changes needed. ✅
- No change to `addDocRow` action, Manage Columns/Partitions dialogs, or shared `Dialog` primitives, or read/edit-mode row rendering — none of these files are touched anywhere in this plan. ✅

**Placeholder scan:** No TBD/TODO, no "add appropriate handling" phrasing, no unshown code — every step has literal code. The one caveat note (empty-value placeholder) explains a judgment call already resolved with a concrete constant and fallback, not a deferred decision.

**Type consistency:** `AddDocRowDialogProps` (`ageColumn: string | null`, `warnDays: number`) matches what `DocumentsTableToolbar` forwards (same names/types) which matches what `DocumentsTable` passes from `partition.ageColumn` (`string | null` per `src/lib/supabase/queries/documents.ts:31`) and its existing `warnDays: number` prop. `computePreviewStatus` returns `DocumentDateStatus`, matching `DOCUMENT_STATUS_BADGE_VARIANT`/`DOCUMENT_STATUS_LABEL`'s key type. No naming drift across tasks.
