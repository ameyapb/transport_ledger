# Phase 4 Sub-plan 3 — Documents Extensibility Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Execution note (added mid-plan):** Tasks 1-5 were executed via superpowers:subagent-driven-development (fresh implementer + reviewer subagent per task). That process was too slow for a plan this size, so per user instruction, execution switched to direct in-session implementation starting at Task 6 — no more per-task subagent dispatch. See CLAUDE.md's Process & Collaboration section for the resulting standing rule on multi-phase plans.

**Status:**
- Task 1 (slugifyColumnKey helper) — **DONE** (commit `f833202`)
- Task 2 (Documents constants + isDocColumnKeyTaken query helper) — **DONE** (commits `f92c902`, fix `e74675c`)
- Task 3 (addDocColumn server action) — **DONE** (commit `5b31b63`)
- Task 4 (addDocRow server action) — **DONE** (commit `faecca1`)
- Task 5 (addDocPartition + deleteDocRow server actions) — **DONE** (commit `260b2bc`)
- Task 6 (DocumentsTableToolbar — Add Row + Add Column UI) — **DONE** (commit `00af027`)
- Task 7 (DeleteDocRowButton — role-gated delete-row UI) — **DONE** (commit `444d8d3`)
- Task 8 (AddDocPartitionControl + wire isAdmin through the page tree) — **DONE** (commit `ea19c03`)
- Task 9 (Roadmap note + final verification) — **DONE** (commit `7de9fcd`)

**Goal:** Let Admin/User roles extend the Documents tab live — add a row to a partition, add a column to a partition, add an entirely new partition — and let Admin soft-delete a doc row, all with zero schema migrations.

**Architecture:** Four new server actions under `src/lib/actions/` follow the exact shape of the existing `update-doc-cell.ts`/`delete-shipment.ts`/`config-list.ts` actions (role-check → validate → Supabase call → structured log → typed result). One new pure helper (`slugifyColumnKey`) turns free-text column labels into camelCase keys. UI additions are a toolbar in `DocumentsTable` (Add Row / Add Column / delete-row icon) and an inline "+ Add Partition" control in `DocumentsPageClient`, both using the existing inline-expand-in-place pattern (no new modal component) and `router.refresh()` for refetching, matching the rest of the Documents feature.

**Tech Stack:** Next.js Server Actions, Supabase JS client, React (client components), shadcn/ui (`Input`, `Select`, `Button`), `sonner` toast, existing `ConfirmDeleteDialog`.

## Global Constraints

- No schema changes — all four operations use the existing `doc_partitions`/`doc_columns`/`doc_rows` tables and existing RLS (per design doc "Data layer" section).
- Add Row / Add Column / Add Partition require roles `[ADMIN, USER]`; Delete Row requires `[ADMIN]` only — matching `DOC_CELL_EDIT_ALLOWED_ROLES` / the `deleteShipment` precedent.
- Every action independently re-checks its own role requirement server-side (defense in depth), returning `NOT_AUTHORIZED_ERROR` from `@/lib/constants/shipment` on failure.
- `sort_order` for new columns/partitions is always computed server-side as `max(sort_order) + 1` over active siblings — never client-supplied.
- All new server actions log a structured JSON line via `console.log`/`console.error` (action label, actor id, relevant ids, timestamp) on both success and failure, mirroring `update-doc-cell.ts` / `delete-shipment.ts`.
- All four mutations refetch via `router.refresh()` on success — no manual client-state patching, no `window.location.reload()`.
- No magic strings/numbers — every new literal (table names, action log labels, error messages, role lists, column type values) lives in a named constant in `src/lib/constants/documents.ts` (or a new `-ui` constants file where appropriate), not inline.
- Every new server action and pure helper gets colocated Vitest tests; every new UI piece gets React Testing Library tests. Full suite must pass and `tsc` must be clean before considering any task done.

---

## File Structure

**New files:**
- `src/lib/documents/slugify-column-key.ts` — pure label-to-camelCase-key helper.
- `src/lib/documents/slugify-column-key.test.ts` — unit tests.
- `src/lib/actions/add-doc-column.ts` — server action.
- `src/lib/actions/add-doc-column.test.ts`
- `src/lib/actions/add-doc-row.ts` — server action.
- `src/lib/actions/add-doc-row.test.ts`
- `src/lib/actions/add-doc-partition.ts` — server action.
- `src/lib/actions/add-doc-partition.test.ts`
- `src/lib/actions/delete-doc-row.ts` — server action.
- `src/lib/actions/delete-doc-row.test.ts`
- `src/lib/supabase/queries/documents.ts` — add `isDocColumnKeyTaken` query helper (existing file, see Task 2).
- `src/components/documents/documents-table-toolbar.tsx` — "+ Add Column" / "+ Add Row" toolbar with inline expand-in-place Add Column form.
- `src/components/documents/documents-table-toolbar.test.tsx`
- `src/components/documents/add-doc-partition-control.tsx` — inline expand-in-place Add Partition control.
- `src/components/documents/add-doc-partition-control.test.tsx`
- `src/components/documents/delete-doc-row-button.tsx` — trailing icon button + `ConfirmDeleteDialog` wiring for a single row.
- `src/components/documents/delete-doc-row-button.test.tsx`

**Modified files:**
- `src/lib/constants/documents.ts` — new table/action/error constants.
- `src/lib/constants/documents-ui.ts` — new UI-facing constants (column type options, etc.) if the file doesn't already hold them (check during Task 2).
- `src/components/documents/documents-table.tsx` — render toolbar, thread `isAdmin`/`partitionId`/`onColumnAdded` etc., render delete-row button per row.
- `src/components/documents/documents-page-client.tsx` — render Add Partition control below `TabsList`, thread `isAdmin` down, `useRouter` for refresh, set `activePartitionId` on partition creation.
- `src/app/(shell)/documents/page.tsx` — compute `isAdmin`, pass to `DocumentsPageClient`.
- `src/components/documents/documents-table.test.tsx` — extend for toolbar/delete-row rendering.
- `src/components/documents/documents-page-client.test.tsx` — extend for Add Partition control.
- `src/app/(shell)/documents/documents-page.test.tsx` — extend for `isAdmin` plumbing.
- `docs/implementation-roadmap.md` — Phase 6 section gets the roadmap note from the design doc.

---

## Task 1: `slugifyColumnKey` helper

**Files:**
- Create: `src/lib/documents/slugify-column-key.ts`
- Test: `src/lib/documents/slugify-column-key.test.ts`

**Interfaces:**
- Produces: `slugifyColumnKey(label: string): string` — used by Task 3 (`addDocColumn`).

- [x] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { slugifyColumnKey } from "./slugify-column-key";

describe("slugifyColumnKey", () => {
  it("lowercases a single word", () => {
    expect(slugifyColumnKey("Name")).toBe("name");
  });

  it("camelCases a multi-word label", () => {
    expect(slugifyColumnKey("Registration No")).toBe("registrationNo");
  });

  it("camelCases a label with three or more words", () => {
    expect(slugifyColumnKey("Date Of Commencement")).toBe("dateOfCommencement");
  });

  it("treats punctuation as a word separator", () => {
    expect(slugifyColumnKey("Policy No.")).toBe("policyNo");
  });

  it("treats numbers as part of a word, not a separator", () => {
    expect(slugifyColumnKey("RC Book 2")).toBe("rcBook2");
  });

  it("trims leading and trailing whitespace before slugifying", () => {
    expect(slugifyColumnKey("  Expiry Date  ")).toBe("expiryDate");
  });

  it("collapses runs of separators into a single word boundary", () => {
    expect(slugifyColumnKey("Reg. / Renewal Date")).toBe("regRenewalDate");
  });

  it("returns an empty string when the label has no alphanumeric content", () => {
    expect(slugifyColumnKey("---")).toBe("");
  });

  it("returns an empty string for a blank label", () => {
    expect(slugifyColumnKey("   ")).toBe("");
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/documents/slugify-column-key.test.ts`
Expected: FAIL with "Cannot find module './slugify-column-key'"

- [x] **Step 3: Write the implementation**

```ts
const NON_ALPHANUMERIC_RUN_PATTERN = /[^a-zA-Z0-9]+/;

export function slugifyColumnKey(label: string): string {
  const words = label
    .trim()
    .split(NON_ALPHANUMERIC_RUN_PATTERN)
    .filter((word) => word.length > 0);

  if (words.length === 0) {
    return "";
  }

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index === 0) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}
```

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/documents/slugify-column-key.test.ts`
Expected: PASS, all 9 tests green

- [x] **Step 5: Commit**

```bash
git add src/lib/documents/slugify-column-key.ts src/lib/documents/slugify-column-key.test.ts
git commit -m "feat: add slugifyColumnKey helper for Documents Add Column"
```

---

## Task 2: Constants + `isDocColumnKeyTaken` query helper

**Files:**
- Modify: `src/lib/constants/documents.ts`
- Modify: `src/lib/supabase/queries/documents.ts`
- Test: no standalone test file — this helper is exercised indirectly through Task 3's action tests (it is a thin Supabase query wrapper, consistent with `isConfigValueTaken` in `config-lists.ts`, which also has no direct unit test in this codebase).

**Interfaces:**
- Consumes: `createSupabaseServerClient` from `@/lib/supabase/server`; `DOC_COLUMNS_TABLE` from `@/lib/constants/documents`.
- Produces: `isDocColumnKeyTaken(partitionId: string, key: string): Promise<boolean>` — used by Task 3 (`addDocColumn`). Also produces the new constants below, used by Tasks 3-6.

- [x] **Step 1: Add new constants**

Read the current contents of `src/lib/constants/documents.ts` first (already read above), then append:

```ts
export const DOC_COLUMN_TYPES = ["text", "number", "date"] as const;
export type DocColumnTypeValue = (typeof DOC_COLUMN_TYPES)[number];

export const DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY = "name";
export const DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL = "Name";
export const DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE: DocColumnTypeValue = "text";

export const ADD_DOC_COLUMN_ERROR_BLANK_LABEL = "Column label cannot be blank.";
export const ADD_DOC_COLUMN_ERROR_INVALID_TYPE = "Column type must be text, number, or date.";
export const ADD_DOC_COLUMN_ERROR_EMPTY_KEY =
  "This label doesn't contain any letters or numbers. Choose a different label.";
export const ADD_DOC_COLUMN_ERROR_WRITE_FAILED = "Could not add the column. Please try again.";
export const ADD_DOC_COLUMN_ACTION_LOG_LABEL = "add_doc_column";
export function buildAddDocColumnDuplicateError(label: string): string {
  return `A column named "${label}" already exists in this partition.`;
}

export const ADD_DOC_ROW_ERROR_WRITE_FAILED = "Could not add the row. Please try again.";
export const ADD_DOC_ROW_ACTION_LOG_LABEL = "add_doc_row";

export const ADD_DOC_PARTITION_ERROR_BLANK_NAME = "Partition name cannot be blank.";
export const ADD_DOC_PARTITION_ERROR_WRITE_FAILED = "Could not add the partition. Please try again.";
export const ADD_DOC_PARTITION_ACTION_LOG_LABEL = "add_doc_partition";

export const DELETE_DOC_ROW_ERROR_WRITE_FAILED = "Could not delete the row. Please try again.";
export const DELETE_DOC_ROW_ACTION_LOG_LABEL = "delete_doc_row";
```

- [x] **Step 2: Add the query helper**

In `src/lib/supabase/queries/documents.ts`, add below the existing `getDocPartitionsWithData`:

```ts
export async function isDocColumnKeyTaken(partitionId: string, key: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .select("id")
    .eq("partition_id", partitionId)
    .eq("key", key)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return false;
  }

  return data !== null;
}
```

- [x] **Step 3: Verify existing tests still pass**

Run: `npx vitest run src/lib/supabase src/lib/constants`
Expected: PASS (no existing tests reference these files directly, so this should be a no-op check; the goal is to confirm nothing else imports these modules in a way that breaks on the additions)

Run also: `npx tsc --noEmit`
Expected: no new type errors

- [x] **Step 4: Commit**

```bash
git add src/lib/constants/documents.ts src/lib/supabase/queries/documents.ts
git commit -m "feat: add Documents extensibility constants and isDocColumnKeyTaken query"
```

---

## Task 3: `addDocColumn` server action

**Files:**
- Create: `src/lib/actions/add-doc-column.ts`
- Test: `src/lib/actions/add-doc-column.test.ts`

**Interfaces:**
- Consumes: `getCurrentProfile` (`@/lib/auth/get-current-profile`), `hasRole` (`@/lib/auth/has-role`), `USER_ROLE_ADMIN`/`USER_ROLE_USER` (`@/lib/constants/auth`), `NOT_AUTHORIZED_ERROR` (`@/lib/constants/shipment`), `slugifyColumnKey` (Task 1), `isDocColumnKeyTaken` (Task 2), `DOC_COLUMNS_TABLE`/`DOC_COLUMN_TYPES`/`ADD_DOC_COLUMN_*` constants (Task 2).
- Produces: `addDocColumn(input: { partitionId: string; label: string; type: string }): Promise<AddDocColumnResult>` where `AddDocColumnResult = { success: true; columnId: string } | { success: false; error: string }` — used by Task 6 (toolbar UI).

- [x] **Step 1: Write the failing tests**

```ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockFrom = vi.fn();
const mockSelect = vi.fn();
const mockEq = vi.fn();
const mockEq2 = vi.fn();
const mockIs = vi.fn();
const mockMaybeSingle = vi.fn();
const mockInsertSelect = vi.fn();
const mockInsertSingle = vi.fn();
const mockInsert = vi.fn();
const mockOrder = vi.fn();
const mockPartitionEq = vi.fn();
const mockPartitionIs = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

function setupDuplicateCheckChain(taken: boolean) {
  mockMaybeSingle.mockResolvedValue({ data: taken ? { id: "existing" } : null, error: null });
  mockIs.mockReturnValue({ maybeSingle: mockMaybeSingle });
  mockEq2.mockReturnValue({ is: mockIs });
  mockEq.mockReturnValue({ eq: mockEq2 });
  mockSelect.mockReturnValue({ eq: mockEq });
}

function setupSortOrderChain(existingColumns: Array<{ sort_order: number }>) {
  mockPartitionIs.mockResolvedValue({ data: existingColumns, error: null });
  mockPartitionEq.mockReturnValue({ is: mockPartitionIs });
  mockOrder.mockReturnValue({ eq: mockPartitionEq });
}

function setupInsertChain(columnId: string | null, error: { message: string } | null) {
  mockInsertSingle.mockResolvedValue({
    data: columnId ? { id: columnId } : null,
    error,
  });
  mockInsertSelect.mockReturnValue({ single: mockInsertSingle });
  mockInsert.mockReturnValue({ select: mockInsertSelect });
}

describe("addDocColumn", () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank label", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "   ", type: "text" });

    expect(result).toEqual({ success: false, error: "Column label cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an invalid type", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "currency" });

    expect(result).toEqual({ success: false, error: "Column type must be text, number, or date." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a label that slugifies to an empty key", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "---", type: "text" });

    expect(result).toEqual({
      success: false,
      error: "This label doesn't contain any letters or numbers. Choose a different label.",
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a duplicate key within the same partition", async () => {
    setupDuplicateCheckChain(true);
    mockFrom.mockReturnValue({ select: mockSelect });
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({
      success: false,
      error: 'A column named "Policy No" already exists in this partition.',
    });
  });

  it("computes sort_order as max(existing) + 1 and inserts on success", async () => {
    setupDuplicateCheckChain(false);
    setupSortOrderChain([{ sort_order: 1 }, { sort_order: 3 }]);
    setupInsertChain("new-col-id", null);

    mockFrom.mockReturnValue({
      select: (columns: string) => {
        if (columns === "id") return mockSelect();
        return { eq: mockPartitionEq };
      },
      insert: mockInsert,
    });
    mockSelect.mockReturnValue({ eq: mockEq });

    const { addDocColumn } = await import("./add-doc-column");
    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        partition_id: "p1",
        key: "policyNo",
        label: "Policy No",
        type: "text",
        sort_order: 4,
      }),
    );
    expect(result).toEqual({ success: true, columnId: "new-col-id" });
  });

  it("returns a write-failed error when the insert fails", async () => {
    setupDuplicateCheckChain(false);
    setupSortOrderChain([]);
    setupInsertChain(null, { message: "boom" });

    mockFrom.mockReturnValue({
      select: (columns: string) => {
        if (columns === "id") return mockSelect();
        return { eq: mockPartitionEq };
      },
      insert: mockInsert,
    });
    mockSelect.mockReturnValue({ eq: mockEq });

    const { addDocColumn } = await import("./add-doc-column");
    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({ success: false, error: "Could not add the column. Please try again." });
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/add-doc-column.test.ts`
Expected: FAIL with "Cannot find module './add-doc-column'"

- [x] **Step 3: Write the implementation**

```ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { isDocColumnKeyTaken } from "@/lib/supabase/queries/documents";
import { slugifyColumnKey } from "@/lib/documents/slugify-column-key";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_COLUMN_ACTION_LOG_LABEL,
  ADD_DOC_COLUMN_ERROR_BLANK_LABEL,
  ADD_DOC_COLUMN_ERROR_EMPTY_KEY,
  ADD_DOC_COLUMN_ERROR_INVALID_TYPE,
  ADD_DOC_COLUMN_ERROR_WRITE_FAILED,
  buildAddDocColumnDuplicateError,
  DOC_COLUMN_TYPES,
  DOC_COLUMNS_TABLE,
  type DocColumnTypeValue,
} from "@/lib/constants/documents";

const DOC_COLUMN_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type AddDocColumnResult =
  | { success: true; columnId: string }
  | { success: false; error: string };

function isDocColumnType(value: string): value is DocColumnTypeValue {
  return (DOC_COLUMN_TYPES as readonly string[]).includes(value);
}

export async function addDocColumn({
  partitionId,
  label,
  type,
}: {
  partitionId: string;
  label: string;
  type: string;
}): Promise<AddDocColumnResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_COLUMN_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmedLabel = label.trim();
  if (trimmedLabel.length === 0) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_BLANK_LABEL };
  }

  if (!isDocColumnType(type)) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_INVALID_TYPE };
  }

  const key = slugifyColumnKey(trimmedLabel);
  if (key.length === 0) {
    return { success: false, error: ADD_DOC_COLUMN_ERROR_EMPTY_KEY };
  }

  if (await isDocColumnKeyTaken(partitionId, key)) {
    return { success: false, error: buildAddDocColumnDuplicateError(trimmedLabel) };
  }

  const supabase = await createSupabaseServerClient();

  const { data: siblingColumns } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .select("sort_order")
    .eq("partition_id", partitionId)
    .is("deleted_at", null);

  const nextSortOrder =
    ((siblingColumns ?? []).reduce(
      (max: number, column: { sort_order: number }) => Math.max(max, column.sort_order),
      -1,
    )) + 1;

  const { data, error } = await supabase
    .from(DOC_COLUMNS_TABLE)
    .insert({
      partition_id: partitionId,
      key,
      label: trimmedLabel,
      type,
      sort_order: nextSortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_COLUMN_ACTION_LOG_LABEL,
        partitionId,
        key,
        actorId: profile.id,
        error: error?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_COLUMN_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_COLUMN_ACTION_LOG_LABEL,
      partitionId,
      columnId: data.id,
      key,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, columnId: data.id };
}
```

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/actions/add-doc-column.test.ts`
Expected: PASS, all tests green. If the mock chain shape doesn't line up with the implementation's actual call order, adjust the test mocks to match the real chained calls rather than changing the production code's Supabase call shape — the mocks are order-sensitive and must mirror `supabase.from(...).select(...).eq(...).is(...)` for the sort-order query and `supabase.from(...).select(...).eq(...).eq(...).is(...).maybeSingle()` for the duplicate check (routed through `isDocColumnKeyTaken`).

- [x] **Step 5: Commit**

```bash
git add src/lib/actions/add-doc-column.ts src/lib/actions/add-doc-column.test.ts
git commit -m "feat: add addDocColumn server action"
```

---

## Task 4: `addDocRow` server action

**Files:**
- Create: `src/lib/actions/add-doc-row.ts`
- Test: `src/lib/actions/add-doc-row.test.ts`

**Interfaces:**
- Consumes: `getCurrentProfile`, `hasRole`, `USER_ROLE_ADMIN`/`USER_ROLE_USER`, `NOT_AUTHORIZED_ERROR`, `DOC_ROWS_TABLE`, `ADD_DOC_ROW_*` constants (Task 2).
- Produces: `addDocRow(input: { partitionId: string }): Promise<AddDocRowResult>` where `AddDocRowResult = { success: true; rowId: string } | { success: false; error: string }` — used by Task 6 (toolbar UI).

- [x] **Step 1: Write the failing tests**

```ts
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

    const result = await addDocRow({ partitionId: "p1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a blank row for the given partition on success", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-row-id" }, error: null });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1" });

    expect(mockInsert).toHaveBeenCalledWith({ partition_id: "p1", values: {} });
    expect(result).toEqual({ success: true, rowId: "new-row-id" });
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1" });

    expect(result).toEqual({ success: false, error: "Could not add the row. Please try again." });
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/add-doc-row.test.ts`
Expected: FAIL with "Cannot find module './add-doc-row'"

- [x] **Step 3: Write the implementation**

```ts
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

export async function addDocRow({ partitionId }: { partitionId: string }): Promise<AddDocRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_ROW_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(DOC_ROWS_TABLE)
    .insert({ partition_id: partitionId, values: {} })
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

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/actions/add-doc-row.test.ts`
Expected: PASS, all tests green

- [x] **Step 5: Commit**

```bash
git add src/lib/actions/add-doc-row.ts src/lib/actions/add-doc-row.test.ts
git commit -m "feat: add addDocRow server action"
```

---

## Task 5: `addDocPartition` and `deleteDocRow` server actions

**Files:**
- Create: `src/lib/actions/add-doc-partition.ts`
- Test: `src/lib/actions/add-doc-partition.test.ts`
- Create: `src/lib/actions/delete-doc-row.ts`
- Test: `src/lib/actions/delete-doc-row.test.ts`

**Interfaces:**
- Consumes: same auth/constants imports as prior tasks, plus `DOC_PARTITIONS_TABLE`, `DOC_COLUMNS_TABLE`, `DOC_ROWS_TABLE`, `DOC_NEW_PARTITION_DEFAULT_COLUMN_*` constants (Task 2).
- Produces: `addDocPartition(input: { name: string }): Promise<AddDocPartitionResult>` where `AddDocPartitionResult = { success: true; partitionId: string } | { success: false; error: string }`, and `deleteDocRow(input: { rowId: string }): Promise<DeleteDocRowResult>` where `DeleteDocRowResult = { success: true } | { success: false; error: string }` — both used by Task 6/7 (UI).

- [x] **Step 1: Write the failing tests for `addDocPartition`**

```ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockPartitionSingle = vi.fn();
const mockPartitionSelect = vi.fn(() => ({ single: mockPartitionSingle }));
const mockPartitionInsert = vi.fn(() => ({ select: mockPartitionSelect }));

const mockSiblingIs = vi.fn();
const mockSiblingSelect = vi.fn(() => ({ is: mockSiblingIs }));

const mockColumnInsert = vi.fn();

const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("addDocPartition", () => {
  beforeEach(() => {
    mockPartitionSingle.mockReset();
    mockSiblingIs.mockReset();
    mockColumnInsert.mockReset();
    mockFrom.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });

    mockFrom.mockImplementation((table: string) => {
      if (table === "doc_partitions") {
        return { select: mockSiblingSelect, insert: mockPartitionInsert };
      }
      if (table === "doc_columns") {
        return { insert: mockColumnInsert };
      }
      throw new Error(`unexpected table ${table}`);
    });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addDocPartition } = await import("./add-doc-partition");

    const result = await addDocPartition({ name: "New Partition" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank name", async () => {
    const { addDocPartition } = await import("./add-doc-partition");

    const result = await addDocPartition({ name: "   " });

    expect(result).toEqual({ success: false, error: "Partition name cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("creates the partition and its default Name column on success", async () => {
    mockSiblingIs.mockResolvedValue({ data: [{ sort_order: 0 }, { sort_order: 2 }], error: null });
    mockPartitionSingle.mockResolvedValue({ data: { id: "new-partition-id" }, error: null });
    mockColumnInsert.mockResolvedValue({ error: null });

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(mockPartitionInsert).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Fixed Deposits", sort_order: 3, age_column: null }),
    );
    expect(mockColumnInsert).toHaveBeenCalledWith({
      partition_id: "new-partition-id",
      key: "name",
      label: "Name",
      type: "text",
      sort_order: 0,
    });
    expect(result).toEqual({ success: true, partitionId: "new-partition-id" });
  });

  it("returns a write-failed error when the partition insert fails", async () => {
    mockSiblingIs.mockResolvedValue({ data: [], error: null });
    mockPartitionSingle.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(result).toEqual({ success: false, error: "Could not add the partition. Please try again." });
    expect(mockColumnInsert).not.toHaveBeenCalled();
  });

  it("still returns success if the partition insert succeeds but the default column insert fails, logging the partial state", async () => {
    mockSiblingIs.mockResolvedValue({ data: [], error: null });
    mockPartitionSingle.mockResolvedValue({ data: { id: "new-partition-id" }, error: null });
    mockColumnInsert.mockResolvedValue({ error: { message: "column boom" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(result).toEqual({ success: true, partitionId: "new-partition-id" });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/add-doc-partition.test.ts`
Expected: FAIL with "Cannot find module './add-doc-partition'"

- [x] **Step 3: Write the `addDocPartition` implementation**

```ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  ADD_DOC_PARTITION_ACTION_LOG_LABEL,
  ADD_DOC_PARTITION_ERROR_BLANK_NAME,
  ADD_DOC_PARTITION_ERROR_WRITE_FAILED,
  DOC_COLUMNS_TABLE,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL,
  DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE,
  DOC_PARTITIONS_TABLE,
} from "@/lib/constants/documents";

const DOC_PARTITION_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const DEFAULT_COLUMN_SORT_ORDER = 0;

export type AddDocPartitionResult =
  | { success: true; partitionId: string }
  | { success: false; error: string };

export async function addDocPartition({ name }: { name: string }): Promise<AddDocPartitionResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_PARTITION_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const trimmedName = name.trim();
  if (trimmedName.length === 0) {
    return { success: false, error: ADD_DOC_PARTITION_ERROR_BLANK_NAME };
  }

  const supabase = await createSupabaseServerClient();

  const { data: siblingPartitions } = await supabase
    .from(DOC_PARTITIONS_TABLE)
    .select("sort_order")
    .is("deleted_at", null);

  const nextSortOrder =
    ((siblingPartitions ?? []).reduce(
      (max: number, partition: { sort_order: number }) => Math.max(max, partition.sort_order),
      -1,
    )) + 1;

  const { data: partitionData, error: partitionError } = await supabase
    .from(DOC_PARTITIONS_TABLE)
    .insert({ name: trimmedName, sort_order: nextSortOrder, age_column: null })
    .select("id")
    .single();

  if (partitionError || !partitionData) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
        name: trimmedName,
        actorId: profile.id,
        error: partitionError?.message,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: ADD_DOC_PARTITION_ERROR_WRITE_FAILED };
  }

  const partitionId = partitionData.id;

  const { error: columnError } = await supabase.from(DOC_COLUMNS_TABLE).insert({
    partition_id: partitionId,
    key: DOC_NEW_PARTITION_DEFAULT_COLUMN_KEY,
    label: DOC_NEW_PARTITION_DEFAULT_COLUMN_LABEL,
    type: DOC_NEW_PARTITION_DEFAULT_COLUMN_TYPE,
    sort_order: DEFAULT_COLUMN_SORT_ORDER,
  });

  if (columnError) {
    console.error(
      JSON.stringify({
        action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
        partitionId,
        actorId: profile.id,
        error: columnError.message,
        note: "partition created but default column insert failed",
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: true, partitionId };
  }

  console.log(
    JSON.stringify({
      action: ADD_DOC_PARTITION_ACTION_LOG_LABEL,
      partitionId,
      name: trimmedName,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, partitionId };
}
```

- [x] **Step 4: Run `addDocPartition` tests to verify they pass**

Run: `npx vitest run src/lib/actions/add-doc-partition.test.ts`
Expected: PASS, all tests green

- [x] **Step 5: Write the failing tests for `deleteDocRow`**

```ts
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

describe("deleteDocRow", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
  });

  it("rejects a 'user' role (non-admin) without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the row for an admin", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the row. Please try again." });
  });
});
```

- [x] **Step 6: Run `deleteDocRow` tests to verify they fail**

Run: `npx vitest run src/lib/actions/delete-doc-row.test.ts`
Expected: FAIL with "Cannot find module './delete-doc-row'"

- [x] **Step 7: Write the `deleteDocRow` implementation**

```ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_DOC_ROW_ACTION_LOG_LABEL,
  DELETE_DOC_ROW_ERROR_WRITE_FAILED,
  DOC_ROWS_TABLE,
} from "@/lib/constants/documents";

export type DeleteDocRowResult = { success: true } | { success: false; error: string };

export async function deleteDocRow({ rowId }: { rowId: string }): Promise<DeleteDocRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(DOC_ROWS_TABLE).update({ deleted_at: deletedAt }).eq("id", rowId);

  if (error) {
    return { success: false, error: DELETE_DOC_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_DOC_ROW_ACTION_LOG_LABEL,
      rowId,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
```

- [x] **Step 8: Run `deleteDocRow` tests to verify they pass**

Run: `npx vitest run src/lib/actions/delete-doc-row.test.ts`
Expected: PASS, all tests green

- [x] **Step 9: Commit**

```bash
git add src/lib/actions/add-doc-partition.ts src/lib/actions/add-doc-partition.test.ts src/lib/actions/delete-doc-row.ts src/lib/actions/delete-doc-row.test.ts
git commit -m "feat: add addDocPartition and deleteDocRow server actions"
```

---

## Task 6: `DocumentsTableToolbar` — Add Row + Add Column UI

**Files:**
- Create: `src/components/documents/documents-table-toolbar.tsx`
- Test: `src/components/documents/documents-table-toolbar.test.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`

**Interfaces:**
- Consumes: `addDocColumn` (Task 3), `addDocRow` (Task 4), `DOC_COLUMN_TYPES` (Task 2), shadcn `Button`/`Input`/`Select`/`SelectTrigger`/`SelectContent`/`SelectItem`/`SelectValue`, `toast` from `sonner`, `useRouter` from `next/navigation`.
- Produces: `DocumentsTableToolbar` component with props `{ partitionId: string }`, rendered by `DocumentsTable` only when `editable` — used by Task 6's own modification of `documents-table.tsx`.

- [x] **Step 1: Write the failing tests**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTableToolbar } from "./documents-table-toolbar";

const mockAddDocColumn = vi.fn();
const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: (...args: unknown[]) => mockAddDocColumn(...args) }));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

describe("DocumentsTableToolbar", () => {
  beforeEach(() => {
    mockAddDocColumn.mockReset();
    mockAddDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders Add Row and Add Column buttons", () => {
    render(<DocumentsTableToolbar partitionId="p1" />);

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add column/i })).toBeInTheDocument();
  });

  it("calls addDocRow and refreshes on Add Row click", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r1" });
    const user = userEvent.setup();
    render(<DocumentsTableToolbar partitionId="p1" />);

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await waitFor(() => expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when Add Row fails", async () => {
    mockAddDocRow.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<DocumentsTableToolbar partitionId="p1" />);

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("expands an inline label + type form when Add Column is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTableToolbar partitionId="p1" />);

    await user.click(screen.getByRole("button", { name: /add column/i }));

    expect(screen.getByLabelText(/column label/i)).toBeInTheDocument();
  });

  it("submits the inline form, refreshes, and collapses back to the button on success", async () => {
    mockAddDocColumn.mockResolvedValue({ success: true, columnId: "c1" });
    const user = userEvent.setup();
    render(<DocumentsTableToolbar partitionId="p1" />);

    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.type(screen.getByLabelText(/column label/i), "Policy No");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    await waitFor(() =>
      expect(mockAddDocColumn).toHaveBeenCalledWith({ partitionId: "p1", label: "Policy No", type: "text" }),
    );
    expect(mockRefresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByLabelText(/column label/i)).not.toBeInTheDocument());
  });

  it("collapses the inline form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTableToolbar partitionId="p1" />);

    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/column label/i)).not.toBeInTheDocument();
    expect(mockAddDocColumn).not.toHaveBeenCalled();
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx`
Expected: FAIL with "Cannot find module './documents-table-toolbar'"

- [x] **Step 3: Write the implementation**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDocColumn } from "@/lib/actions/add-doc-column";
import { addDocRow } from "@/lib/actions/add-doc-row";
import { DOC_COLUMN_TYPES, type DocColumnTypeValue } from "@/lib/constants/documents";

const DOC_COLUMN_TYPE_LABELS: Record<DocColumnTypeValue, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
};

const ADD_ROW_SUCCESS_MESSAGE = "Row added";
const ADD_COLUMN_SUCCESS_MESSAGE = "Column added";
const DEFAULT_COLUMN_TYPE: DocColumnTypeValue = "text";

type DocumentsTableToolbarProps = {
  partitionId: string;
};

export function DocumentsTableToolbar({ partitionId }: DocumentsTableToolbarProps) {
  const router = useRouter();
  const [isAddColumnFormOpen, setIsAddColumnFormOpen] = useState(false);
  const [columnLabel, setColumnLabel] = useState("");
  const [columnType, setColumnType] = useState<DocColumnTypeValue>(DEFAULT_COLUMN_TYPE);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetAddColumnForm() {
    setIsAddColumnFormOpen(false);
    setColumnLabel("");
    setColumnType(DEFAULT_COLUMN_TYPE);
  }

  async function handleAddRow() {
    const result = await addDocRow({ partitionId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(ADD_ROW_SUCCESS_MESSAGE);
    router.refresh();
  }

  async function handleAddColumnSubmit() {
    setIsSubmitting(true);
    const result = await addDocColumn({ partitionId, label: columnLabel, type: columnType });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_COLUMN_SUCCESS_MESSAGE);
    router.refresh();
    resetAddColumnForm();
  }

  return (
    <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
      <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
        + Add Row
      </Button>

      {isAddColumnFormOpen ? (
        <div className="flex items-center gap-2">
          <Label htmlFor="new-doc-column-label" className="sr-only">
            Column label
          </Label>
          <Input
            id="new-doc-column-label"
            aria-label="Column label"
            placeholder="Column label"
            value={columnLabel}
            onChange={(event) => setColumnLabel(event.target.value)}
            className="h-8 w-48"
            autoFocus
          />
          <Select value={columnType} onValueChange={(value) => setColumnType(value as DocColumnTypeValue)}>
            <SelectTrigger aria-label="Column type" className="h-8 w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DOC_COLUMN_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {DOC_COLUMN_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button type="button" size="sm" onClick={handleAddColumnSubmit} disabled={isSubmitting}>
            Add
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={resetAddColumnForm}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => setIsAddColumnFormOpen(true)}>
          + Add Column
        </Button>
      )}
    </div>
  );
}
```

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/documents-table-toolbar.test.tsx`
Expected: PASS, all tests green

- [x] **Step 5: Wire the toolbar into `DocumentsTable`**

Modify `src/components/documents/documents-table.tsx`: add an `editable` gate around a new `DocumentsTableToolbar`, wrapping the existing `<div className="border border-border bg-card">` content. Add the import and render it as the first child inside that wrapper, above `<div className="overflow-x-auto">`:

```tsx
import { DocumentsTableToolbar } from "./documents-table-toolbar";
```

```tsx
  return (
    <div className="border border-border bg-card">
      {editable && <DocumentsTableToolbar partitionId={partition.id} />}
      <div className="overflow-x-auto">
```

- [x] **Step 6: Extend `documents-table.test.tsx`**

Add to `src/components/documents/documents-table.test.tsx`, alongside the existing mocks near the top:

```tsx
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: vi.fn().mockResolvedValue({ success: true, rowId: "new" }) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn().mockResolvedValue({ success: true, columnId: "new" }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
```

And add these test cases inside the existing `describe("DocumentsTable", ...)` block:

```tsx
  it("renders the Add Row / Add Column toolbar when editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable />);

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add column/i })).toBeInTheDocument();
  });

  it("does not render the toolbar when not editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable={false} />);

    expect(screen.queryByRole("button", { name: /add row/i })).not.toBeInTheDocument();
  });
```

- [x] **Step 7: Run the full Documents component test suite**

Run: `npx vitest run src/components/documents`
Expected: PASS, all tests green (including previously-existing tests)

- [x] **Step 8: Commit**

```bash
git add src/components/documents/documents-table-toolbar.tsx src/components/documents/documents-table-toolbar.test.tsx src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: add Add Row / Add Column toolbar to DocumentsTable"
```

---

## Task 7: `DeleteDocRowButton` — role-gated delete-row UI

**Files:**
- Create: `src/components/documents/delete-doc-row-button.tsx`
- Test: `src/components/documents/delete-doc-row-button.test.tsx`
- Modify: `src/components/documents/documents-table.tsx`
- Modify: `src/components/documents/documents-table.test.tsx`

**Interfaces:**
- Consumes: `deleteDocRow` (Task 5), `ConfirmDeleteDialog` (`@/components/shared/confirm-delete-dialog`), `resolveRowLabel` logic already in `documents-table.tsx` (passed in as a `rowLabel` string prop, matching the pattern `DocumentCell` already uses), `useRouter`, `toast`, `lucide-react` `Trash2` icon.
- Produces: `DeleteDocRowButton` component with props `{ rowId: string; rowLabel: string }` — used by Task 7's modification of `documents-table.tsx`.

- [x] **Step 1: Write the failing tests**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocRowButton } from "./delete-doc-row-button";

const mockDeleteDocRow = vi.fn();
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: (...args: unknown[]) => mockDeleteDocRow(...args) }));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

describe("DeleteDocRowButton", () => {
  beforeEach(() => {
    mockDeleteDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("opens a confirm dialog naming the row when the delete icon is clicked", async () => {
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/MH-12-AB-1234/)).toBeInTheDocument();
  });

  it("calls deleteDocRow, toasts, and refreshes when the dialog is confirmed", async () => {
    mockDeleteDocRow.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocRow).toHaveBeenCalledWith({ rowId: "r1" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it("does not call deleteDocRow when the dialog is cancelled", async () => {
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockDeleteDocRow).not.toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when the delete fails", async () => {
    mockDeleteDocRow.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/delete-doc-row-button.test.tsx`
Expected: FAIL with "Cannot find module './delete-doc-row-button'"

- [x] **Step 3: Write the implementation**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocRow } from "@/lib/actions/delete-doc-row";

const DELETE_DOC_ROW_SUCCESS_MESSAGE = "Row deleted";

type DeleteDocRowButtonProps = {
  rowId: string;
  rowLabel: string;
};

export function DeleteDocRowButton({ rowId, rowLabel }: DeleteDocRowButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocRow({ rowId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_ROW_SUCCESS_MESSAGE);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${rowLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${rowLabel}"? This row will be soft-deleted.`}
      />
    </>
  );
}
```

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/delete-doc-row-button.test.tsx`
Expected: PASS, all tests green

- [x] **Step 5: Wire `DeleteDocRowButton` into `DocumentsTable`**

Modify `src/components/documents/documents-table.tsx`. Add `isAdmin: boolean` to `DocumentsTableProps`, add the import, add a trailing header cell and trailing row cell gated on `isAdmin`:

```tsx
import { DeleteDocRowButton } from "./delete-doc-row-button";
```

```tsx
type DocumentsTableProps = {
  partition: DocPartition;
  warnDays: number;
  editable: boolean;
  isAdmin: boolean;
};
```

```tsx
export function DocumentsTable({ partition, warnDays, editable, isAdmin }: DocumentsTableProps) {
```

In the header row, after the existing `hasAgeColumn` header block:

```tsx
              {isAdmin && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
```

In the body row, after the existing `hasAgeColumn` cell block:

```tsx
                {isAdmin && (
                  <TableCell>
                    <DeleteDocRowButton rowId={row.id} rowLabel={resolveRowLabel(partition, row.values)} />
                  </TableCell>
                )}
```

- [x] **Step 6: Extend `documents-table.test.tsx` for `isAdmin`**

Add `vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: vi.fn().mockResolvedValue({ success: true }) }));` to the mocks, add `isAdmin={false}` (or omit, defaulting per test) to every existing `<DocumentsTable ... />` render call so the props stay explicit, and add:

```tsx
  it("renders a delete-row button per row when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.getAllByRole("button", { name: /^delete/i })).toHaveLength(dscPartition.rows.length);
  });

  it("does not render delete-row buttons when isAdmin is false", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /^delete/i })).not.toBeInTheDocument();
  });
```

Update every pre-existing `render(<DocumentsTable .../>)` call in this file to pass `isAdmin={false}` explicitly (required prop, no default) so the earlier tests keep compiling and passing.

- [x] **Step 7: Run the full Documents component test suite**

Run: `npx vitest run src/components/documents`
Expected: PASS, all tests green

- [x] **Step 8: Commit**

```bash
git add src/components/documents/delete-doc-row-button.tsx src/components/documents/delete-doc-row-button.test.tsx src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: add role-gated delete-row button to DocumentsTable"
```

---

## Task 8: `AddDocPartitionControl` + wire `isAdmin` through the page tree

**Files:**
- Create: `src/components/documents/add-doc-partition-control.tsx`
- Test: `src/components/documents/add-doc-partition-control.test.tsx`
- Modify: `src/components/documents/documents-page-client.tsx`
- Modify: `src/components/documents/documents-page-client.test.tsx`
- Modify: `src/app/(shell)/documents/page.tsx`
- Modify: `src/app/(shell)/documents/documents-page.test.tsx`

**Interfaces:**
- Consumes: `addDocPartition` (Task 5), `useRouter`, `toast`, shadcn `Button`/`Input`.
- Produces: `AddDocPartitionControl` component with props `{ onCreated: (partitionId: string) => void }` — consumed by `DocumentsPageClient`.

- [x] **Step 1: Write the failing tests for `AddDocPartitionControl`**

```tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AddDocPartitionControl } from "./add-doc-partition-control";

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

describe("AddDocPartitionControl", () => {
  beforeEach(() => {
    mockAddDocPartition.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders a collapsed + Add Partition button", () => {
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    expect(screen.getByRole("button", { name: /add partition/i })).toBeInTheDocument();
  });

  it("expands an inline name field when clicked", async () => {
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));

    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("submits, refreshes, calls onCreated with the new id, and collapses on success", async () => {
    mockAddDocPartition.mockResolvedValue({ success: true, partitionId: "new-p" });
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={onCreated} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockAddDocPartition).toHaveBeenCalledWith({ name: "Fixed Deposits" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledWith("new-p");
    await waitFor(() => expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument());
  });

  it("shows an error toast and stays expanded when the create fails", async () => {
    mockAddDocPartition.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("collapses without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
    expect(mockAddDocPartition).not.toHaveBeenCalled();
  });
});
```

- [x] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/documents/add-doc-partition-control.test.tsx`
Expected: FAIL with "Cannot find module './add-doc-partition-control'"

- [x] **Step 3: Write the implementation**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocPartition } from "@/lib/actions/add-doc-partition";

const ADD_PARTITION_SUCCESS_MESSAGE = "Partition added";

type AddDocPartitionControlProps = {
  onCreated: (partitionId: string) => void;
};

export function AddDocPartitionControl({ onCreated }: AddDocPartitionControlProps) {
  const router = useRouter();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetForm() {
    setIsFormOpen(false);
    setName("");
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
  }

  if (!isFormOpen) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setIsFormOpen(true)}>
        + Add Partition
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor="new-doc-partition-name" className="sr-only">
        Partition name
      </Label>
      <Input
        id="new-doc-partition-name"
        aria-label="Partition name"
        placeholder="Partition name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="h-8 w-52"
        autoFocus
      />
      <Button type="button" size="sm" onClick={handleSubmit} disabled={isSubmitting}>
        Create
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
        Cancel
      </Button>
    </div>
  );
}
```

- [x] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/documents/add-doc-partition-control.test.tsx`
Expected: PASS, all tests green

- [x] **Step 5: Wire `AddDocPartitionControl` and `isAdmin` into `DocumentsPageClient`**

Read the current full file (already read above) and rewrite `src/components/documents/documents-page-client.tsx`:

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import { AddDocPartitionControl } from "./add-doc-partition-control";
import type { DocPartition } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentsPageClientProps = {
  partitions: DocPartition[];
  warnDays: number;
  editable: boolean;
  isAdmin: boolean;
};

export function DocumentsPageClient({ partitions, warnDays, editable, isAdmin }: DocumentsPageClientProps) {
  const router = useRouter();
  const [activePartitionId, setActivePartitionId] = useState(partitions[0]?.id ?? "");

  function handlePartitionCreated(partitionId: string) {
    setActivePartitionId(partitionId);
    router.refresh();
  }

  return (
    <Tabs
      value={activePartitionId}
      onValueChange={setActivePartitionId}
      orientation="vertical"
      className="flex-row items-start gap-4"
    >
      <div className="flex w-52 shrink-0 flex-col gap-2">
        <TabsList className="h-fit w-full flex-col items-stretch gap-px rounded-none border border-border bg-card p-0">
          <span className="px-4.5 pt-2.5 pb-2.5 font-mono text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Partitions
          </span>
          {partitions.map((partition) => (
            <TabsTrigger
              key={partition.id}
              value={partition.id}
              className={cn(
                "h-auto justify-between rounded-none border-0 border-l-2 border-l-transparent px-4.5 py-2.5 text-[13px] font-medium text-muted-foreground shadow-none",
                "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
                "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
              )}
            >
              <span className="truncate">{partition.name}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground",
                  activePartitionId === partition.id && "bg-primary/15 text-primary",
                )}
              >
                {partition.rows.length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        {editable && <AddDocPartitionControl onCreated={handlePartitionCreated} />}
      </div>

      {partitions.map((partition) => (
        <TabsContent key={partition.id} value={partition.id} className="min-w-0">
          <PanelSectionCard icon={FileText} title={partition.name} meta={`${partition.rows.length} rows`}>
            <DocumentsTable partition={partition} warnDays={warnDays} editable={editable} isAdmin={isAdmin} />
          </PanelSectionCard>
        </TabsContent>
      ))}
    </Tabs>
  );
}
```

- [x] **Step 6: Wire `isAdmin` into `page.tsx`**

Modify `src/app/(shell)/documents/page.tsx`:

```tsx
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";
import { DocumentsPageClient } from "@/components/documents/documents-page-client";

const DOC_CELL_EDIT_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export default async function DocumentsPage() {
  const [{ partitions, warnDays }, profile] = await Promise.all([
    getDocPartitionsWithData(),
    getCurrentProfile(),
  ]);

  const editable = hasRole(profile, DOC_CELL_EDIT_ALLOWED_ROLES);
  const isAdmin = hasRole(profile, [USER_ROLE_ADMIN]);

  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Documents</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Track expiry and renewal dates for vehicle documents, insurance, and other business records
        </p>
      </div>
      <DocumentsPageClient partitions={partitions} warnDays={warnDays} editable={editable} isAdmin={isAdmin} />
    </div>
  );
}
```

- [x] **Step 7: Extend `documents-page-client.test.tsx` and `documents-page.test.tsx`**

In `src/components/documents/documents-page-client.test.tsx`, add mocks for the new action and router, pass `isAdmin` to every render call, and add:

```tsx
vi.mock("@/lib/actions/add-doc-partition", () => ({
  addDocPartition: vi.fn().mockResolvedValue({ success: true, partitionId: "new-p" }),
}));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: vi.fn().mockResolvedValue({ success: true, rowId: "new" }) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn().mockResolvedValue({ success: true, columnId: "new" }) }));
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
```

```tsx
  it("renders the Add Partition control when editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /add partition/i })).toBeInTheDocument();
  });

  it("does not render the Add Partition control when not editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable={false} isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /add partition/i })).not.toBeInTheDocument();
  });
```

Update all pre-existing `<DocumentsPageClient .../>` calls in this file to pass `isAdmin={false}` explicitly.

In `src/app/(shell)/documents/documents-page.test.tsx`, add the same four action mocks plus the `next/navigation` mock alongside the existing ones at the top of the file (mirroring `documents-page-client.test.tsx`'s additions), so `page.tsx`'s now-deeper client tree still resolves under test.

- [x] **Step 8: Run the full test suite and typecheck**

Run: `npx vitest run`
Expected: PASS, full suite green, no regressions

Run: `npx tsc --noEmit`
Expected: clean, no new errors beyond the 2 pre-existing unrelated lint errors already tracked in the roadmap (this is a typecheck, not lint, so those shouldn't even surface here)

- [x] **Step 9: Commit**

```bash
git add src/components/documents/add-doc-partition-control.tsx src/components/documents/add-doc-partition-control.test.tsx src/components/documents/documents-page-client.tsx src/components/documents/documents-page-client.test.tsx "src/app/(shell)/documents/page.tsx" "src/app/(shell)/documents/documents-page.test.tsx"
git commit -m "feat: add AddDocPartitionControl and thread isAdmin through Documents page"
```

---

## Task 9: Roadmap note + final verification

**Files:**
- Modify: `docs/implementation-roadmap.md`

**Interfaces:**
- None — documentation-only task.

- [x] **Step 1: Add the Phase 6 roadmap note**

In `docs/implementation-roadmap.md`, under the `## Phase 6 — Trash (Unified)` section (currently starting at line 171), add a bullet after the `**Goal:**` line documenting that Phase 4 sub-plan 3 introduces real soft-deleted `doc_rows` before any Trash UI exists to see or restore them — the same situation Phase 1 already created for trashed shipments, so Trash's initial build must account for data that already exists, not just the shape of a future source:

```markdown
## Phase 6 — Trash (Unified)

**Goal:** One Trash view across every soft-deleted source built in Phases 1, 4, 5.

**Note:** Phase 4 sub-plan 3 makes Documents rows soft-deletable (`deleted_at`) before this phase's unified Trash view exists. Real soft-deleted `doc_rows` will already be in the database by the time Trash is built — the same situation Phase 1 created for trashed shipments — so Trash's initial build must account for that existing data, not just the shape of a future source.

- Unified Trash view: entries, Statement of Bills rows, Documents rows — tagged by source, sorted by `deletedAt` descending.
```

Also update the `### Sub-plan 3 — Extensibility` bullet list under Phase 4 (around line 138-142) to mark it complete, following the same style as sub-plans 1 and 2's completion notes — fill in the actual test count and verification status once Task 9 Step 2 below is run, e.g.:

```markdown
### Sub-plan 3 — Extensibility (Add Row / Add Column / Add Partition) ([design](superpowers/specs/2026-08-16-phase4-subplan3-documents-extensibility-design.md), [plan](superpowers/plans/2026-08-16-phase4-subplan3-documents-extensibility.md))
- Add Row: appends a blank row with all current partition columns present.
- Add Column: label + type (text/number/date), key auto-slugified from the label, duplicate-key names rejected via toast, existing rows backfilled blank for the new key.
- Add Partition: creates a new named section starting with a single "Name" text column, extensible via Add Column from there.
- Soft-delete + role-gated delete (Admin only) for doc rows, same pattern established in Phase 2. **Complete**, full test suite passing (N tests), `tsc` clean.
```

- [x] **Step 2: Run the full verification pass**

Run: `npx vitest run`
Expected: PASS, full suite green

Run: `npx tsc --noEmit`
Expected: clean

Run: `npx next build`
Expected: clean build, no new errors

Fill in the actual passing test count from the `vitest run` summary into the roadmap bullet from Step 1.

- [x] **Step 3: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Phase 4 sub-plan 3 complete and add Phase 6 doc_rows note"
```

---

## Self-Review Notes

- **Spec coverage:** Add Row (Task 4+6), Add Column (Task 3+6, with slugification Task 1, duplicate check Task 2), Add Partition (Task 5+8, with default Name column), Delete Row role-gated Admin-only (Task 5+7), `isAdmin` computed in `page.tsx` and threaded down (Task 8), `router.refresh()` refetch strategy used by every mutation (Tasks 6/7/8), roadmap note (Task 9). All design doc sections are covered.
- **Manual browser verification:** Not included as an automated step since no headless-browser driver is guaranteed available in the execution environment (consistent with Phase 3/4 sub-plan precedent) — flag to the user for a manual pass across Admin/User/Other roles before considering this sub-plan fully signed off, same as prior sub-plans.
