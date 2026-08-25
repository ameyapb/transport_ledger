# Phase 6 — Unified Trash Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One unified Trash view aggregating soft-deleted rows from `shipments`, `statement_of_bills`, and `doc_rows`, with role-gated (Admin-only) single-row and bulk Restore / Delete Permanently actions.

**Architecture:** A single server query (`getTrashedItems`) unions the three already-soft-deleted sources into one `TrashItem[]` shape tagged by `source` (`shipment` | `statement` | `doc`), sorted by `deletedAt` descending. Two new server actions (`restoreTrashItem`, `purgeTrashItem`) each dispatch on `source` to the correct table, both gated `Admin`-only via the existing `getCurrentProfile()`/`hasRole()` pattern (app-layer only — RLS stays as-is, matching how `deleteShipment` etc. are already gated). Bulk variants (`restoreTrashItems`, `purgeTrashItems`) loop the single-item logic. The Trash page is a client component driven by the server-fetched list, with checkbox multi-select, a bulk-action bar, and per-row action buttons, reusing the existing `ConfirmDeleteDialog` pattern for Delete Permanently.

**Tech Stack:** Next.js Server Actions, Supabase (Postgres), shadcn/ui (`Table`, `Checkbox`, `Badge`, `AlertDialog`), existing `getCurrentProfile`/`hasRole` auth helpers.

## Global Constraints

- Restore and Delete Permanently are both Admin-only (`USER_ROLE_ADMIN`), enforced in the server action exactly like `deleteShipment` — no PIN prompts anywhere (project-wide policy, PINs fully removed in Phase 2).
- Restoring a `statement` item whose `linked_runsheet_bill_id` or `linked_toll_bill_id` points at a bill that no longer exists must strip that link as part of the restore update (confirmed: "strip the link on restore").
- No new dependency, no schema/migration change — `deleted_at` already exists on all three source tables from prior phases.
- Money/amount fields already use `numeric` in Postgres; nothing in this phase touches arithmetic, so no new precision concerns.
- Delete/restore/purge actions must be logged with actor id + timestamp, matching the existing `console.log(JSON.stringify({...}))` pattern in `delete-shipment.ts` / `delete-doc-row.ts` / `delete-statement-of-bill-row.ts`.
- Follow existing action-result shape: `{ success: true } | { success: false; error: string }` (or `{ success: true; data: T }` where an action returns data).
- Constants (error strings, log labels, table names) go in `src/lib/constants/trash.ts` — no magic strings/numbers inline (project-wide rule).

---

## Sub-plan A — Data layer: unified query + restore/purge actions

**Scope:** `src/lib/constants/trash.ts`, `src/lib/supabase/queries/trash.ts`, `src/lib/actions/restore-trash-item.ts`, `src/lib/actions/purge-trash-item.ts`, plus their four colocated test files. No UI in this sub-plan. 6 files touched — within the single-session budget.

### Task A1: Trash constants

**Files:**
- Create: `src/lib/constants/trash.ts`

**Interfaces:**
- Produces: `TRASH_SOURCE_SHIPMENT`, `TRASH_SOURCE_STATEMENT`, `TRASH_SOURCE_DOC` string constants; `TrashSource` union type; error/log-label constants used by Tasks A2-A3.

- [ ] **Step 1: Write the file**

```typescript
// src/lib/constants/trash.ts

export const TRASH_SOURCE_SHIPMENT = "shipment" as const;
export const TRASH_SOURCE_STATEMENT = "statement" as const;
export const TRASH_SOURCE_DOC = "doc" as const;

export const TRASH_SOURCES = [TRASH_SOURCE_SHIPMENT, TRASH_SOURCE_STATEMENT, TRASH_SOURCE_DOC] as const;
export type TrashSource = (typeof TRASH_SOURCES)[number];

export const TRASH_SOURCE_LABELS: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: "Entry",
  [TRASH_SOURCE_STATEMENT]: "Statement of Bills",
  [TRASH_SOURCE_DOC]: "Document",
};

export const RESTORE_TRASH_ITEM_ACTION_LOG_LABEL = "restore_trash_item";
export const PURGE_TRASH_ITEM_ACTION_LOG_LABEL = "purge_trash_item";

export const TRASH_ERROR_NOT_AUTHORIZED = "You are not authorized to perform this action.";
export const TRASH_ERROR_UNKNOWN_SOURCE = "Unknown trash item source.";
export const RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED = "Could not restore this item. Please try again.";
export const PURGE_TRASH_ITEM_ERROR_WRITE_FAILED = "Could not permanently delete this item. Please try again.";

export const RESTORE_TRASH_ITEM_SUCCESS_MESSAGE = "Item restored";
export const PURGE_TRASH_ITEM_SUCCESS_MESSAGE = "Item permanently deleted";
export const RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE = "Items restored";
export const PURGE_TRASH_ITEMS_SUCCESS_MESSAGE = "Items permanently deleted";
```

- [ ] **Step 2: No test needed for a pure-constants file (nothing to assert beyond values used directly by consumers' tests). Commit.**

```bash
git add src/lib/constants/trash.ts
git commit -m "feat: add Trash constants for Phase 6"
```

---

### Task A2: Unified trash query

**Files:**
- Create: `src/lib/supabase/queries/trash.ts`
- Test: `src/lib/supabase/queries/trash.test.ts`

**Interfaces:**
- Consumes: `TrashSource`, `TRASH_SOURCE_SHIPMENT`, `TRASH_SOURCE_STATEMENT`, `TRASH_SOURCE_DOC` from `@/lib/constants/trash`; `SHIPMENTS_TABLE` from `@/lib/constants/shipment`; `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills`; `DOC_ROWS_TABLE`, `DOC_PARTITIONS_TABLE` from `@/lib/constants/documents`; `createSupabaseServerClient` from `@/lib/supabase/server`.
- Produces:
  ```typescript
  export type TrashItem = {
    id: string;
    source: TrashSource;
    deletedAt: string;
    title: string;
    subtitle: string | null;
    partitionId: string | null;
  };
  export async function getTrashedItems(): Promise<TrashItem[]>;
  ```
  `getTrashedItems` is consumed by the Trash page in Sub-plan B.

Query notes:
- `shipments`: select `id, deleted_at, shipment_no, vehicle_no, date_of_loading` where `deleted_at is not null`. `title` = `shipment_no || vehicle_no || "Untitled entry"`, `subtitle` = `date_of_loading` formatted via existing `formatDate` helper (check `src/lib/format-date.ts` for the exported function name before using it) or left as the raw ISO date if formatting isn't trivially reusable here — prefer reusing the existing helper.
- `statement_of_bills`: select `id, deleted_at, bill_no, tanker_no, party_name` where `deleted_at is not null`. `title` = `bill_no || tanker_no || "Untitled row"`, `subtitle` = `party_name`.
- `doc_rows`: select `id, deleted_at, partition_id, values` where `deleted_at is not null`, plus a separate `doc_partitions` select (`id, name`) to map `partition_id` to a human partition name (do NOT filter partitions by `deleted_at is null` here — a doc_row can be trashed independently of its partition, and we still want to label it correctly even if the partition itself was later trashed; fall back to `"Unknown partition"` if no match). `title` = first non-empty string value from the row's `values` jsonb (any key), fallback `"Untitled row"`. `subtitle` = the partition name.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/supabase/queries/trash.test.ts
import { describe, expect, it, vi } from "vitest";

const mockShipmentsIs = vi.fn();
const mockShipmentsSelect = vi.fn(() => ({ not: vi.fn(() => ({ order: vi.fn(async () => mockShipmentsIs())) })) }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    from: (table: string) => {
      if (table === "shipments") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  { id: "s1", deleted_at: "2026-08-20T00:00:00Z", shipment_no: "SH1", vehicle_no: "MH01", date_of_loading: "2026-08-01" },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "statement_of_bills") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  { id: "sob1", deleted_at: "2026-08-21T00:00:00Z", bill_no: "B1", tanker_no: "TK1", party_name: "Acme" },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "doc_rows") {
        return {
          select: () => ({
            not: () => ({
              order: async () => ({
                data: [
                  { id: "d1", deleted_at: "2026-08-19T00:00:00Z", partition_id: "p1", values: { registrationNo: "MH46CU0071" } },
                ],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "doc_partitions") {
        return { select: () => ({ data: [{ id: "p1", name: "Vehicle Documents" }], error: null }) };
      }
      throw new Error(`unexpected table ${table}`);
    },
  })),
}));

describe("getTrashedItems", () => {
  it("aggregates trashed shipments, statement rows, and doc rows sorted by deletedAt descending", async () => {
    const { getTrashedItems } = await import("./trash");
    const items = await getTrashedItems();

    expect(items.map((item) => item.id)).toEqual(["sob1", "s1", "d1"]);
    expect(items[0]).toMatchObject({ source: "statement", title: "B1", subtitle: "Acme" });
    expect(items[1]).toMatchObject({ source: "shipment", title: "SH1" });
    expect(items[2]).toMatchObject({ source: "doc", title: "MH46CU0071", subtitle: "Vehicle Documents", partitionId: "p1" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/supabase/queries/trash.test.ts`
Expected: FAIL with "Cannot find module './trash'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/supabase/queries/trash.ts
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE, DOC_PARTITIONS_TABLE } from "@/lib/constants/documents";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  type TrashSource,
} from "@/lib/constants/trash";

export type TrashItem = {
  id: string;
  source: TrashSource;
  deletedAt: string;
  title: string;
  subtitle: string | null;
  partitionId: string | null;
};

const UNTITLED_ENTRY_LABEL = "Untitled entry";
const UNTITLED_ROW_LABEL = "Untitled row";
const UNKNOWN_PARTITION_LABEL = "Unknown partition";

type TrashedShipmentRecord = {
  id: string;
  deleted_at: string;
  shipment_no: string | null;
  vehicle_no: string | null;
  date_of_loading: string | null;
};

type TrashedStatementRecord = {
  id: string;
  deleted_at: string;
  bill_no: string | null;
  tanker_no: string | null;
  party_name: string | null;
};

type TrashedDocRowRecord = {
  id: string;
  deleted_at: string;
  partition_id: string;
  values: Record<string, string> | null;
};

async function fetchTrashedShipments(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("id, deleted_at, shipment_no, vehicle_no, date_of_loading")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error || !data) return [];

  return (data as TrashedShipmentRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_SHIPMENT,
    deletedAt: record.deleted_at,
    title: record.shipment_no || record.vehicle_no || UNTITLED_ENTRY_LABEL,
    subtitle: record.date_of_loading,
    partitionId: null,
  }));
}

async function fetchTrashedStatementRows(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("id, deleted_at, bill_no, tanker_no, party_name")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false });

  if (error || !data) return [];

  return (data as TrashedStatementRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_STATEMENT,
    deletedAt: record.deleted_at,
    title: record.bill_no || record.tanker_no || UNTITLED_ROW_LABEL,
    subtitle: record.party_name,
    partitionId: null,
  }));
}

function firstNonEmptyValue(values: Record<string, string> | null): string | null {
  if (!values) return null;
  for (const key of Object.keys(values)) {
    const value = values[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return null;
}

async function fetchTrashedDocRows(): Promise<TrashItem[]> {
  const supabase = await createSupabaseServerClient();
  const [rowsResult, partitionsResult] = await Promise.all([
    supabase
      .from(DOC_ROWS_TABLE)
      .select("id, deleted_at, partition_id, values")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase.from(DOC_PARTITIONS_TABLE).select("id, name"),
  ]);

  if (rowsResult.error || !rowsResult.data) return [];

  const partitionNameById = new Map<string, string>(
    ((partitionsResult.data ?? []) as { id: string; name: string }[]).map((partition) => [
      partition.id,
      partition.name,
    ]),
  );

  return (rowsResult.data as TrashedDocRowRecord[]).map((record) => ({
    id: record.id,
    source: TRASH_SOURCE_DOC,
    deletedAt: record.deleted_at,
    title: firstNonEmptyValue(record.values) ?? UNTITLED_ROW_LABEL,
    subtitle: partitionNameById.get(record.partition_id) ?? UNKNOWN_PARTITION_LABEL,
    partitionId: record.partition_id,
  }));
}

export async function getTrashedItems(): Promise<TrashItem[]> {
  const [shipments, statementRows, docRows] = await Promise.all([
    fetchTrashedShipments(),
    fetchTrashedStatementRows(),
    fetchTrashedDocRows(),
  ]);

  return [...shipments, ...statementRows, ...docRows].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/supabase/queries/trash.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/queries/trash.ts src/lib/supabase/queries/trash.test.ts
git commit -m "feat: add unified getTrashedItems query for Phase 6 Trash"
```

---

### Task A3: Restore action (single item), with dangling-link stripping

**Files:**
- Create: `src/lib/actions/restore-trash-item.ts`
- Test: `src/lib/actions/restore-trash-item.test.ts`

**Interfaces:**
- Consumes: `getCurrentProfile` from `@/lib/auth/get-current-profile`; `hasRole` from `@/lib/auth/has-role`; `USER_ROLE_ADMIN` from `@/lib/constants/auth`; `TrashSource`, `TRASH_SOURCE_SHIPMENT`, `TRASH_SOURCE_STATEMENT`, `TRASH_SOURCE_DOC`, `TRASH_ERROR_NOT_AUTHORIZED`, `TRASH_ERROR_UNKNOWN_SOURCE`, `RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED`, `RESTORE_TRASH_ITEM_ACTION_LOG_LABEL` from `@/lib/constants/trash`; `SHIPMENTS_TABLE` from `@/lib/constants/shipment`; `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills`; `DOC_ROWS_TABLE` from `@/lib/constants/documents`; `RUNSHEET_BILLS_TABLE` from `@/lib/supabase/queries/runsheet-bills`; `TOLL_BILLS_TABLE` from `@/lib/supabase/queries/toll-bills`.
- Produces:
  ```typescript
  export type RestoreTrashItemResult = { success: true } | { success: false; error: string };
  export async function restoreTrashItem({ id, source }: { id: string; source: TrashSource }): Promise<RestoreTrashItemResult>;
  ```
  Consumed by Task A4 (bulk wrapper) and Sub-plan B's UI.

Logic for the `statement` branch specifically: before clearing `deleted_at`, read the row's `linked_runsheet_bill_id` / `linked_toll_bill_id`. For whichever is non-null, check if that bill id still exists (not-deleted check unnecessary — bills hard-delete, so "exists at all" is the only check). If it doesn't exist, null that link out in the same update as clearing `deleted_at`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/lib/actions/restore-trash-item.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({ getCurrentProfile: () => mockGetCurrentProfile() }));

const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockSingle = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("restoreTrashItem", () => {
  it("rejects non-admin roles", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "u1", role: "user" });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  });

  it("restores a shipment by clearing deleted_at", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockUpdate).toHaveBeenCalledWith({ deleted_at: null });
    expect(mockEq).toHaveBeenCalledWith("id", "s1");
  });

  it("strips a dangling linked_runsheet_bill_id when restoring a statement row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });

    mockFrom.mockImplementation((table: string) => {
      if (table === "statement_of_bills") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { linked_runsheet_bill_id: "missing-bill", linked_toll_bill_id: null },
                error: null,
              }),
            }),
          }),
          update: (payload: Record<string, unknown>) => ({
            eq: async () => {
              expect(payload).toEqual({ deleted_at: null, linked_runsheet_bill_id: null });
              return { error: null };
            },
          }),
        };
      }
      if (table === "runsheet_bills") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
      }
      throw new Error(`unexpected table ${table}`);
    });

    const { restoreTrashItem } = await import("./restore-trash-item");
    const result = await restoreTrashItem({ id: "sob1", source: "statement" });

    expect(result).toEqual({ success: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/actions/restore-trash-item.test.ts`
Expected: FAIL with "Cannot find module './restore-trash-item'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/actions/restore-trash-item.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE } from "@/lib/constants/documents";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  TRASH_ERROR_NOT_AUTHORIZED,
  TRASH_ERROR_UNKNOWN_SOURCE,
  RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED,
  RESTORE_TRASH_ITEM_ACTION_LOG_LABEL,
  type TrashSource,
} from "@/lib/constants/trash";

export type RestoreTrashItemResult = { success: true } | { success: false; error: string };

const SOURCE_TABLE: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: SHIPMENTS_TABLE,
  [TRASH_SOURCE_STATEMENT]: STATEMENT_OF_BILLS_TABLE,
  [TRASH_SOURCE_DOC]: DOC_ROWS_TABLE,
};

async function buildStatementRestorePayload(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  id: string,
): Promise<Record<string, unknown>> {
  const payload: Record<string, unknown> = { deleted_at: null };

  const { data: row } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("linked_runsheet_bill_id, linked_toll_bill_id")
    .eq("id", id)
    .single();

  if (!row) return payload;

  if (row.linked_runsheet_bill_id) {
    const { data: bill } = await supabase
      .from(RUNSHEET_BILLS_TABLE)
      .select("id")
      .eq("id", row.linked_runsheet_bill_id)
      .maybeSingle();
    if (!bill) payload.linked_runsheet_bill_id = null;
  }

  if (row.linked_toll_bill_id) {
    const { data: bill } = await supabase
      .from(TOLL_BILLS_TABLE)
      .select("id")
      .eq("id", row.linked_toll_bill_id)
      .maybeSingle();
    if (!bill) payload.linked_toll_bill_id = null;
  }

  return payload;
}

export async function restoreTrashItem({
  id,
  source,
}: {
  id: string;
  source: TrashSource;
}): Promise<RestoreTrashItemResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: TRASH_ERROR_NOT_AUTHORIZED };
  }

  const table = SOURCE_TABLE[source];
  if (!table) {
    return { success: false, error: TRASH_ERROR_UNKNOWN_SOURCE };
  }

  const supabase = await createSupabaseServerClient();
  const payload = source === TRASH_SOURCE_STATEMENT ? await buildStatementRestorePayload(supabase, id) : { deleted_at: null };

  const { error } = await supabase.from(table).update(payload).eq("id", id);

  if (error) {
    return { success: false, error: RESTORE_TRASH_ITEM_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: RESTORE_TRASH_ITEM_ACTION_LOG_LABEL,
      itemId: id,
      source,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/actions/restore-trash-item.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/restore-trash-item.ts src/lib/actions/restore-trash-item.test.ts
git commit -m "feat: add Admin-gated restoreTrashItem action with dangling-link cleanup"
```

---

### Task A4: Purge action (single item) + bulk wrappers for restore and purge

**Files:**
- Create: `src/lib/actions/purge-trash-item.ts`
- Test: `src/lib/actions/purge-trash-item.test.ts`
- Modify: `src/lib/actions/restore-trash-item.ts` (add `restoreTrashItems` bulk export)
- Modify: `src/lib/actions/restore-trash-item.test.ts` (add bulk test case)

**Interfaces:**
- Consumes: same imports as Task A3, plus `PURGE_TRASH_ITEM_ERROR_WRITE_FAILED`, `PURGE_TRASH_ITEM_ACTION_LOG_LABEL` from `@/lib/constants/trash`.
- Produces:
  ```typescript
  export type PurgeTrashItemResult = { success: true } | { success: false; error: string };
  export async function purgeTrashItem({ id, source }: { id: string; source: TrashSource }): Promise<PurgeTrashItemResult>;
  export async function purgeTrashItems(items: { id: string; source: TrashSource }[]): Promise<PurgeTrashItemResult>;
  ```
  and in `restore-trash-item.ts`:
  ```typescript
  export async function restoreTrashItems(items: { id: string; source: TrashSource }[]): Promise<RestoreTrashItemResult>;
  ```
  Both bulk functions are consumed by Sub-plan B's bulk-action bar. Bulk semantics: run each item sequentially, short-circuit and return the first failure's error (a business ledger should not partially apply a bulk action silently — if one item fails, stop and report which failed rather than continuing past an error).

Purge deletes the row outright (`.delete()`, not `.update()`) — this is the one place in the whole app that performs a real hard delete, by design (§8.1: "permanently purging from Trash").

- [ ] **Step 1: Write the failing tests**

```typescript
// src/lib/actions/purge-trash-item.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({ getCurrentProfile: () => mockGetCurrentProfile() }));

const mockEq = vi.fn();
const mockDelete = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ delete: mockDelete }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("purgeTrashItem", () => {
  it("rejects non-admin roles", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "u1", role: "user" });

    const { purgeTrashItem } = await import("./purge-trash-item");
    const result = await purgeTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  });

  it("hard-deletes the row for admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });

    const { purgeTrashItem } = await import("./purge-trash-item");
    const result = await purgeTrashItem({ id: "s1", source: "shipment" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("shipments");
    expect(mockDelete).toHaveBeenCalled();
    expect(mockEq).toHaveBeenCalledWith("id", "s1");
  });
});

describe("purgeTrashItems", () => {
  it("stops at the first failure and reports it", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: "boom" } });

    const { purgeTrashItems } = await import("./purge-trash-item");
    const result = await purgeTrashItems([
      { id: "s1", source: "shipment" },
      { id: "s2", source: "shipment" },
    ]);

    expect(result).toEqual({ success: false, error: "Could not permanently delete this item. Please try again." });
    expect(mockEq).toHaveBeenCalledTimes(2);
  });
});
```

Add this case to the existing `restore-trash-item.test.ts` (appended, not replacing existing tests):

```typescript
describe("restoreTrashItems", () => {
  it("restores each item in sequence and returns success when all succeed", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin1", role: "admin" });
    mockEq.mockResolvedValue({ error: null });
    mockUpdate.mockReturnValue({ eq: mockEq });
    mockFrom.mockReturnValue({ update: mockUpdate });

    const { restoreTrashItems } = await import("./restore-trash-item");
    const result = await restoreTrashItems([
      { id: "s1", source: "shipment" },
      { id: "d1", source: "doc" },
    ]);

    expect(result).toEqual({ success: true });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/actions/purge-trash-item.test.ts src/lib/actions/restore-trash-item.test.ts`
Expected: FAIL — `purge-trash-item` module missing, `restoreTrashItems` not exported

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/lib/actions/purge-trash-item.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { DOC_ROWS_TABLE } from "@/lib/constants/documents";
import {
  TRASH_SOURCE_SHIPMENT,
  TRASH_SOURCE_STATEMENT,
  TRASH_SOURCE_DOC,
  TRASH_ERROR_NOT_AUTHORIZED,
  TRASH_ERROR_UNKNOWN_SOURCE,
  PURGE_TRASH_ITEM_ERROR_WRITE_FAILED,
  PURGE_TRASH_ITEM_ACTION_LOG_LABEL,
  type TrashSource,
} from "@/lib/constants/trash";

export type PurgeTrashItemResult = { success: true } | { success: false; error: string };

const SOURCE_TABLE: Record<TrashSource, string> = {
  [TRASH_SOURCE_SHIPMENT]: SHIPMENTS_TABLE,
  [TRASH_SOURCE_STATEMENT]: STATEMENT_OF_BILLS_TABLE,
  [TRASH_SOURCE_DOC]: DOC_ROWS_TABLE,
};

export async function purgeTrashItem({
  id,
  source,
}: {
  id: string;
  source: TrashSource;
}): Promise<PurgeTrashItemResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: TRASH_ERROR_NOT_AUTHORIZED };
  }

  const table = SOURCE_TABLE[source];
  if (!table) {
    return { success: false, error: TRASH_ERROR_UNKNOWN_SOURCE };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(table).delete().eq("id", id);

  if (error) {
    return { success: false, error: PURGE_TRASH_ITEM_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: PURGE_TRASH_ITEM_ACTION_LOG_LABEL,
      itemId: id,
      source,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}

export async function purgeTrashItems(items: { id: string; source: TrashSource }[]): Promise<PurgeTrashItemResult> {
  for (const item of items) {
    const result = await purgeTrashItem(item);
    if (!result.success) return result;
  }
  return { success: true };
}
```

Append to `src/lib/actions/restore-trash-item.ts`:

```typescript
export async function restoreTrashItems(items: { id: string; source: TrashSource }[]): Promise<RestoreTrashItemResult> {
  for (const item of items) {
    const result = await restoreTrashItem(item);
    if (!result.success) return result;
  }
  return { success: true };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/actions/purge-trash-item.test.ts src/lib/actions/restore-trash-item.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/purge-trash-item.ts src/lib/actions/purge-trash-item.test.ts src/lib/actions/restore-trash-item.ts src/lib/actions/restore-trash-item.test.ts
git commit -m "feat: add purgeTrashItem/purgeTrashItems and restoreTrashItems bulk action"
```

---

## Sub-plan B — UI: Trash page, table, multi-select, bulk actions, nav badge

**Scope:** `src/app/(shell)/trash/page.tsx` (replace stub), `src/components/trash/trash-table.tsx`, `src/components/trash/trash-table.test.tsx`, `src/components/trash/trash-bulk-action-bar.tsx`, `src/components/trash/trash-bulk-action-bar.test.tsx`, `src/lib/constants/trash.ts` (append UI copy constants), `src/components/shell/sidebar.tsx` (badge wiring), `src/app/(shell)/layout.tsx` (pass trash count). **Depends on Sub-plan A being complete and merged.** 7 files touched — within the single-session budget.

### Task B1: Trash table component with multi-select + per-row actions

**Files:**
- Create: `src/components/trash/trash-table.tsx`
- Test: `src/components/trash/trash-table.test.tsx`
- Modify: `src/lib/constants/trash.ts` (append)

**Interfaces:**
- Consumes: `TrashItem` from `@/lib/supabase/queries/trash`; `TRASH_SOURCE_LABELS` from `@/lib/constants/trash`; `restoreTrashItem` from `@/lib/actions/restore-trash-item`; `purgeTrashItem` from `@/lib/actions/purge-trash-item`; `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` from `@/components/ui/table`; `Checkbox` from `@/components/ui/checkbox`; `Badge` from `@/components/ui/badge`; `ConfirmDeleteDialog` from `@/components/shared/confirm-delete-dialog`; `toast` from `sonner`; `useRouter` from `next/navigation`.
- Produces:
  ```typescript
  export type TrashTableProps = {
    items: TrashItem[];
    selectedIds: Set<string>;
    onSelectionChange: (selectedIds: Set<string>) => void;
    canManageTrash: boolean;
  };
  export function TrashTable(props: TrashTableProps): JSX.Element;
  ```
  Consumed by the Trash page (Task B2). `selectedIds`/`onSelectionChange` are lifted to the page so the bulk-action bar (Task B2) can read the same selection state.

Append to `src/lib/constants/trash.ts`:

```typescript
export const TRASH_PAGE_TITLE = "Trash";
export const TRASH_PAGE_EMPTY_STATE_MESSAGE = "Nothing in Trash.";
export const TRASH_TABLE_SELECT_ALL_LABEL = "Select all";
export const TRASH_TABLE_RESTORE_LABEL = "Restore";
export const TRASH_TABLE_DELETE_PERMANENTLY_LABEL = "Delete Permanently";
export const TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX = "This will permanently delete";
export const TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX = ". This cannot be undone.";
```

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/trash/trash-table.test.tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TrashTable } from "./trash-table";

const mockRestoreTrashItem = vi.fn();
const mockPurgeTrashItem = vi.fn();
vi.mock("@/lib/actions/restore-trash-item", () => ({ restoreTrashItem: (...args: unknown[]) => mockRestoreTrashItem(...args) }));
vi.mock("@/lib/actions/purge-trash-item", () => ({ purgeTrashItem: (...args: unknown[]) => mockPurgeTrashItem(...args) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ITEMS = [
  { id: "s1", source: "shipment" as const, deletedAt: "2026-08-20T00:00:00Z", title: "SH1", subtitle: "2026-08-01", partitionId: null },
  { id: "d1", source: "doc" as const, deletedAt: "2026-08-19T00:00:00Z", title: "MH46CU0071", subtitle: "Vehicle Documents", partitionId: "p1" },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TrashTable", () => {
  it("renders every item with its source label", () => {
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={true} />);

    expect(screen.getByText("SH1")).toBeInTheDocument();
    expect(screen.getByText("MH46CU0071")).toBeInTheDocument();
    expect(screen.getByText("Entry")).toBeInTheDocument();
    expect(screen.getByText("Document")).toBeInTheDocument();
  });

  it("hides Restore/Delete Permanently actions when canManageTrash is false", () => {
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={false} />);

    expect(screen.queryByRole("button", { name: /restore sh1/i })).not.toBeInTheDocument();
  });

  it("calls restoreTrashItem when Restore is clicked", async () => {
    mockRestoreTrashItem.mockResolvedValue({ success: true });
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={true} />);

    fireEvent.click(screen.getByRole("button", { name: /restore sh1/i }));

    await waitFor(() => expect(mockRestoreTrashItem).toHaveBeenCalledWith({ id: "s1", source: "shipment" }));
  });

  it("toggles row selection via checkbox", () => {
    const onSelectionChange = vi.fn();
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={onSelectionChange} canManageTrash={true} />);

    fireEvent.click(screen.getAllByRole("checkbox")[1]);

    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["s1"]));
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/trash/trash-table.test.tsx`
Expected: FAIL with "Cannot find module './trash-table'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/components/trash/trash-table.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { restoreTrashItem } from "@/lib/actions/restore-trash-item";
import { purgeTrashItem } from "@/lib/actions/purge-trash-item";
import type { TrashItem } from "@/lib/supabase/queries/trash";
import {
  TRASH_SOURCE_LABELS,
  TRASH_TABLE_RESTORE_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX,
  RESTORE_TRASH_ITEM_SUCCESS_MESSAGE,
  PURGE_TRASH_ITEM_SUCCESS_MESSAGE,
} from "@/lib/constants/trash";

export type TrashTableProps = {
  items: TrashItem[];
  selectedIds: Set<string>;
  onSelectionChange: (selectedIds: Set<string>) => void;
  canManageTrash: boolean;
};

export function TrashTable({ items, selectedIds, onSelectionChange, canManageTrash }: TrashTableProps) {
  const router = useRouter();
  const [purgeTargetId, setPurgeTargetId] = useState<string | null>(null);

  function toggleRow(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  async function handleRestore(item: TrashItem) {
    const result = await restoreTrashItem({ id: item.id, source: item.source });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(RESTORE_TRASH_ITEM_SUCCESS_MESSAGE);
    router.refresh();
  }

  async function handlePurgeConfirm(item: TrashItem) {
    const result = await purgeTrashItem({ id: item.id, source: item.source });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(PURGE_TRASH_ITEM_SUCCESS_MESSAGE);
    router.refresh();
  }

  const purgeTarget = items.find((item) => item.id === purgeTargetId) ?? null;

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            {canManageTrash && <TableHead />}
            <TableHead>Source</TableHead>
            <TableHead>Item</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>Deleted</TableHead>
            {canManageTrash && <TableHead>Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => (
            <TableRow key={item.id}>
              {canManageTrash && (
                <TableCell>
                  <Checkbox checked={selectedIds.has(item.id)} onCheckedChange={() => toggleRow(item.id)} />
                </TableCell>
              )}
              <TableCell>
                <Badge>{TRASH_SOURCE_LABELS[item.source]}</Badge>
              </TableCell>
              <TableCell>{item.title}</TableCell>
              <TableCell className="text-muted-foreground">{item.subtitle ?? "-"}</TableCell>
              <TableCell className="text-muted-foreground">{new Date(item.deletedAt).toLocaleString()}</TableCell>
              {canManageTrash && (
                <TableCell>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      aria-label={`Restore ${item.title}`}
                      onClick={() => handleRestore(item)}
                      className="text-sm text-primary hover:underline"
                    >
                      {TRASH_TABLE_RESTORE_LABEL}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete permanently ${item.title}`}
                      onClick={() => setPurgeTargetId(item.id)}
                      className="text-sm text-destructive hover:underline"
                    >
                      {TRASH_TABLE_DELETE_PERMANENTLY_LABEL}
                    </button>
                  </div>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ConfirmDeleteDialog
        open={purgeTarget !== null}
        onOpenChange={(open) => !open && setPurgeTargetId(null)}
        onConfirm={() => purgeTarget && handlePurgeConfirm(purgeTarget)}
        description={`${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX} "${purgeTarget?.title ?? ""}"${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX}`}
      />
    </>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/trash/trash-table.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/trash/trash-table.tsx src/components/trash/trash-table.test.tsx src/lib/constants/trash.ts
git commit -m "feat: add TrashTable with per-row Restore/Delete Permanently"
```

---

### Task B2: Bulk action bar + Trash page wiring

**Files:**
- Create: `src/components/trash/trash-bulk-action-bar.tsx`
- Test: `src/components/trash/trash-bulk-action-bar.test.tsx`
- Modify: `src/app/(shell)/trash/page.tsx` (replace the Phase-6 stub)
- Modify: `src/lib/constants/trash.ts` (append)

**Interfaces:**
- Consumes: `restoreTrashItems` from `@/lib/actions/restore-trash-item`; `purgeTrashItems` from `@/lib/actions/purge-trash-item`; `TrashItem` from `@/lib/supabase/queries/trash`; `getTrashedItems` from `@/lib/supabase/queries/trash`; `getCurrentProfile` from `@/lib/auth/get-current-profile`; `hasRole` from `@/lib/auth/has-role`; `USER_ROLE_ADMIN` from `@/lib/constants/auth`; `TrashTable` from `@/components/trash/trash-table`.
- Produces:
  ```typescript
  export type TrashBulkActionBarProps = {
    selectedItems: TrashItem[];
    onCleared: () => void;
  };
  export function TrashBulkActionBar(props: TrashBulkActionBarProps): JSX.Element | null;
  ```
  The page (`page.tsx`) is a Server Component that fetches `getTrashedItems()` + `getCurrentProfile()` and renders a new client wrapper holding `selectedIds` state (name it `TrashPageClient`, colocated inline in `page.tsx` is NOT allowed since `page.tsx` must stay a Server Component — instead put the client state wrapper directly in `trash-table.tsx`'s sibling; simplest: make `page.tsx` render `<TrashTable>` and `<TrashBulkActionBar>` from a small client component `TrashPageClient` created in this task alongside the bulk-action bar file, OR lift state into a client component named `TrashPageClient` in `src/components/trash/trash-page-client.tsx`). Use the latter: create `src/components/trash/trash-page-client.tsx` in this task too (not listed above — add it as a third file) to hold `selectedIds` state, pass down to both `TrashTable` and `TrashBulkActionBar`, and call `router.refresh()` after a bulk action clears the selection.

Append to `src/lib/constants/trash.ts`:

```typescript
export const TRASH_BULK_ACTION_BAR_RESTORE_LABEL = "Restore selected";
export const TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL = "Delete Permanently selected";
export function buildTrashBulkSelectionLabel(count: number): string {
  return `${count} selected`;
}
```

- [ ] **Step 1: Write the failing tests**

```typescript
// src/components/trash/trash-bulk-action-bar.test.tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TrashBulkActionBar } from "./trash-bulk-action-bar";

const mockRestoreTrashItems = vi.fn();
const mockPurgeTrashItems = vi.fn();
vi.mock("@/lib/actions/restore-trash-item", () => ({ restoreTrashItems: (...args: unknown[]) => mockRestoreTrashItems(...args) }));
vi.mock("@/lib/actions/purge-trash-item", () => ({ purgeTrashItems: (...args: unknown[]) => mockPurgeTrashItems(...args) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SELECTED = [
  { id: "s1", source: "shipment" as const, deletedAt: "2026-08-20T00:00:00Z", title: "SH1", subtitle: null, partitionId: null },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TrashBulkActionBar", () => {
  it("renders nothing when nothing is selected", () => {
    const { container } = render(<TrashBulkActionBar selectedItems={[]} onCleared={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the selection count and restores selected items", async () => {
    mockRestoreTrashItems.mockResolvedValue({ success: true });
    const onCleared = vi.fn();
    render(<TrashBulkActionBar selectedItems={SELECTED} onCleared={onCleared} />);

    expect(screen.getByText("1 selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /restore selected/i }));

    await waitFor(() => expect(mockRestoreTrashItems).toHaveBeenCalledWith([{ id: "s1", source: "shipment" }]));
    await waitFor(() => expect(onCleared).toHaveBeenCalled());
  });

  it("opens a confirm dialog before bulk-purging", async () => {
    mockPurgeTrashItems.mockResolvedValue({ success: true });
    render(<TrashBulkActionBar selectedItems={SELECTED} onCleared={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /delete permanently selected/i }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mockPurgeTrashItems).toHaveBeenCalledWith([{ id: "s1", source: "shipment" }]));
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/trash/trash-bulk-action-bar.test.tsx`
Expected: FAIL with "Cannot find module './trash-bulk-action-bar'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/components/trash/trash-bulk-action-bar.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { restoreTrashItems } from "@/lib/actions/restore-trash-item";
import { purgeTrashItems } from "@/lib/actions/purge-trash-item";
import type { TrashItem } from "@/lib/supabase/queries/trash";
import {
  TRASH_BULK_ACTION_BAR_RESTORE_LABEL,
  TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX,
  RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE,
  PURGE_TRASH_ITEMS_SUCCESS_MESSAGE,
  buildTrashBulkSelectionLabel,
} from "@/lib/constants/trash";

export type TrashBulkActionBarProps = {
  selectedItems: TrashItem[];
  onCleared: () => void;
};

export function TrashBulkActionBar({ selectedItems, onCleared }: TrashBulkActionBarProps) {
  const [isPurgeDialogOpen, setIsPurgeDialogOpen] = useState(false);

  if (selectedItems.length === 0) {
    return null;
  }

  const refs = selectedItems.map((item) => ({ id: item.id, source: item.source }));

  async function handleRestore() {
    const result = await restoreTrashItems(refs);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE);
    onCleared();
  }

  async function handlePurgeConfirm() {
    const result = await purgeTrashItems(refs);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(PURGE_TRASH_ITEMS_SUCCESS_MESSAGE);
    onCleared();
  }

  return (
    <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-4 py-2">
      <span className="text-sm text-muted-foreground">{buildTrashBulkSelectionLabel(selectedItems.length)}</span>
      <button type="button" onClick={handleRestore} className="text-sm text-primary hover:underline">
        {TRASH_BULK_ACTION_BAR_RESTORE_LABEL}
      </button>
      <button
        type="button"
        onClick={() => setIsPurgeDialogOpen(true)}
        className="text-sm text-destructive hover:underline"
      >
        {TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL}
      </button>
      <ConfirmDeleteDialog
        open={isPurgeDialogOpen}
        onOpenChange={setIsPurgeDialogOpen}
        onConfirm={handlePurgeConfirm}
        description={`${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX} ${selectedItems.length} item(s)${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX}`}
      />
    </div>
  );
}
```

```typescript
// src/components/trash/trash-page-client.tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrashTable } from "@/components/trash/trash-table";
import { TrashBulkActionBar } from "@/components/trash/trash-bulk-action-bar";
import type { TrashItem } from "@/lib/supabase/queries/trash";

export type TrashPageClientProps = {
  items: TrashItem[];
  canManageTrash: boolean;
};

export function TrashPageClient({ items, canManageTrash }: TrashPageClientProps) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const selectedItems = items.filter((item) => selectedIds.has(item.id));

  function handleCleared() {
    setSelectedIds(new Set());
    router.refresh();
  }

  return (
    <div>
      {canManageTrash && <TrashBulkActionBar selectedItems={selectedItems} onCleared={handleCleared} />}
      <TrashTable
        items={items}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        canManageTrash={canManageTrash}
      />
    </div>
  );
}
```

Replace `src/app/(shell)/trash/page.tsx`:

```typescript
import { getTrashedItems } from "@/lib/supabase/queries/trash";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { TrashPageClient } from "@/components/trash/trash-page-client";
import { TRASH_PAGE_TITLE, TRASH_PAGE_EMPTY_STATE_MESSAGE } from "@/lib/constants/trash";

export default async function TrashPage() {
  const [items, profile] = await Promise.all([getTrashedItems(), getCurrentProfile()]);
  const canManageTrash = hasRole(profile, [USER_ROLE_ADMIN]);

  return (
    <div className="p-8">
      <h1 className="mb-4 text-xl font-semibold">{TRASH_PAGE_TITLE}</h1>
      {items.length === 0 ? (
        <p className="text-muted-foreground">{TRASH_PAGE_EMPTY_STATE_MESSAGE}</p>
      ) : (
        <TrashPageClient items={items} canManageTrash={canManageTrash} />
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/trash/trash-bulk-action-bar.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/components/trash/trash-bulk-action-bar.tsx src/components/trash/trash-bulk-action-bar.test.tsx src/components/trash/trash-page-client.tsx "src/app/(shell)/trash/page.tsx" src/lib/constants/trash.ts
git commit -m "feat: wire Trash page with bulk Restore/Delete Permanently"
```

---

### Task B3: Nav badge count for Trash

**Files:**
- Modify: `src/app/(shell)/layout.tsx`
- Modify: `src/components/shell/sidebar.tsx`

**Interfaces:**
- Consumes: `getTrashedItems` from `@/lib/supabase/queries/trash` (called in `layout.tsx` alongside the existing `getDocPartitionsWithData`/`getCurrentProfile` calls).
- Produces: `Sidebar` gains a `trashCount?: number` prop rendering the same `Badge` pattern already used for `documentAlertCount`.

- [ ] **Step 1: No new test file — this is a small prop-threading change covered by manual verification in Step 3 below (the existing `Sidebar` has no dedicated test file to extend; skip straight to implementation, consistent with how `documentAlertCount` was wired in without its own test).**

- [ ] **Step 2: Modify `src/app/(shell)/layout.tsx`**

```typescript
import { Sidebar } from "@/components/shell/sidebar";
import { BrandStrip } from "@/components/shell/brand-strip";
import { DocumentAlertBanner } from "@/components/shell/document-alert-banner";
import { Toaster } from "@/components/ui/sonner";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";
import { getTrashedItems } from "@/lib/supabase/queries/trash";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const [profile, { partitions, warnDays }, trashedItems] = await Promise.all([
    getCurrentProfile(),
    getDocPartitionsWithData(),
    getTrashedItems(),
  ]);
  const { expiredCount, warningCount } = computeDocumentAlertCounts(partitions, warnDays);

  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar
        currentUserRole={profile?.role ?? null}
        documentAlertCount={expiredCount + warningCount}
        trashCount={trashedItems.length}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <BrandStrip />
        <DocumentAlertBanner expiredCount={expiredCount} warningCount={warningCount} warnDays={warnDays} />
        <div className="min-w-0 flex-1">{children}</div>
      </main>
      <Toaster />
    </div>
  );
}
```

- [ ] **Step 3: Modify `src/components/shell/sidebar.tsx`**

Change the `SidebarProps` type and badge-rendering block:

```typescript
type SidebarProps = {
  currentUserRole: CurrentProfile["role"] | null;
  documentAlertCount?: number;
  trashCount?: number;
};

const DOCUMENTS_NAV_HREF = "/documents";
const TRASH_NAV_HREF = "/trash";

export function Sidebar({ currentUserRole, documentAlertCount, trashCount }: SidebarProps) {
  const pathname = usePathname();
  const canManageSettings = currentUserRole === USER_ROLE_ADMIN;

  return (
    <aside className="sticky top-0 flex h-screen w-54 shrink-0 flex-col border-r border-border bg-background max-[900px]:w-16 max-[720px]:h-auto max-[720px]:w-full max-[720px]:flex-row max-[720px]:items-center">
      <div className="flex items-center justify-center border-b border-border px-4.5 py-5 max-[720px]:border-r max-[720px]:border-b-0">
        <span className="font-devanagari text-2xl leading-none text-sidebar-primary">
          दगडू शेठ
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-px p-3 max-[720px]:flex-row max-[720px]:overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.href];
          const isActive = pathname === item.href;
          const showDocumentBadge =
            item.href === DOCUMENTS_NAV_HREF && documentAlertCount !== undefined && documentAlertCount > 0;
          const showTrashBadge = item.href === TRASH_NAV_HREF && trashCount !== undefined && trashCount > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              data-active={isActive}
              className={cn(
                "flex items-center gap-2.5 border-l-2 border-transparent px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:bg-white/4 hover:text-foreground max-[900px]:justify-center max-[720px]:border-b-2 max-[720px]:border-l-0",
                isActive &&
                  "border-l-primary bg-primary/12 font-semibold text-foreground max-[720px]:border-b-primary max-[720px]:border-l-transparent",
              )}
            >
              {Icon && <Icon className={cn("size-4 shrink-0", isActive && "text-primary")} />}
              <span className="max-[900px]:hidden">{item.label}</span>
              {showDocumentBadge && (
                <Badge variant="expired" className="max-[900px]:hidden">
                  {documentAlertCount}
                </Badge>
              )}
              {showTrashBadge && (
                <Badge className="max-[900px]:hidden">
                  {trashCount}
                </Badge>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 max-[720px]:border-t-0 max-[720px]:border-l">
        {canManageSettings && (
          <Link
            href={SETTINGS_NAV_ITEM.href}
            className="flex items-center gap-2.5 px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:text-primary max-[900px]:justify-center"
          >
            <SettingsIcon className="size-4 shrink-0" />
            <span className="max-[900px]:hidden">{SETTINGS_NAV_ITEM.label}</span>
          </Link>
        )}
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-2.5 px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:text-primary max-[900px]:justify-center"
          >
            <LogOut className="size-4 shrink-0" />
            <span className="max-[900px]:hidden">Log out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
```

- [ ] **Step 4: Run the full test suite and typecheck**

Run: `npm run test -- --run && npx tsc --noEmit`
Expected: all tests pass, no type errors

- [ ] **Step 5: Manually verify in the browser** — log in as Admin, navigate to a page that trashes a shipment/statement row/doc row (or use existing trashed data if any already exists from Phase 4 sub-plan 3), confirm the `/trash` nav badge count matches, open `/trash`, confirm items from all 3 sources appear tagged and sorted newest-first, select several via checkboxes, bulk Restore, confirm they disappear and badge count drops; trash one again and use single-row Delete Permanently, confirm the confirm dialog appears and the row is gone after confirming. Log in as a `user` role account and confirm Restore/Delete Permanently/checkboxes are hidden (read-only view) while the page itself is still visible (Trash is viewable by non-Admins per the roadmap — only Restore/Purge are Admin-gated; confirm this matches intent before shipping, since the spec's original PIN-gate was on *opening* Trash, not just its actions — flag this to the user in the check-in if it looks off).

- [ ] **Step 6: Commit**

```bash
git add "src/app/(shell)/layout.tsx" src/components/shell/sidebar.tsx
git commit -m "feat: show trashed-item count badge on Trash nav link"
```

---

## Self-Review Notes

- **Spec coverage:** unified view across 3 sources (Task A2/B2) — covered. Multi-select bulk Restore/Delete Permanently + single-row actions (Task A3/A4/B1/B2) — covered. Restore role-gated Admin-only (Task A3, app-layer, confirmed) — covered. Cascade rule (deleting a bill trashes linked SoB rows) — already implemented in Phase 5's `delete-runsheet-bill.ts`/`delete-toll-bill.ts`, verified present, no new work needed this phase. Dangling-reference handling on restore (Task A3, strip-link, confirmed) — covered. Sorted by `deletedAt` descending — covered in `getTrashedItems`.
- **Explicitly out of scope for this plan, flagged not silently dropped:** Trash-page-open PIN gate from the POC (§8) is superseded by Phase 2's real auth — anyone logged in can view Trash, matching how every other "PIN-gated" POC behavior was replaced app-wide; only the genuinely destructive/mutating actions (Restore, Delete Permanently) are Admin-gated, which is the roadmap's stated intent ("Restore becomes role-gated too"). Flagged explicitly in Task B3 Step 5 for a final sanity check with the user since it's a visibility decision worth confirming once the real page is in front of them.
- **Placeholder scan:** no TBD/TODO, every step has concrete runnable code, no "similar to Task N" shorthand.
- **Type consistency:** `TrashItem`/`TrashSource` defined once in Sub-plan A (Task A1/A2) and reused verbatim (same field names: `id`, `source`, `deletedAt`, `title`, `subtitle`, `partitionId`) across `restoreTrashItem`, `purgeTrashItem`, `TrashTable`, `TrashBulkActionBar`, `TrashPageClient`, `page.tsx`. `restoreTrashItems`/`purgeTrashItems` both take `{ id: string; source: TrashSource }[]` consistently.
