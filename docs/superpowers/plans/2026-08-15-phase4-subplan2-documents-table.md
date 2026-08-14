# Phase 4 Sub-plan 2 — Documents Table + Expiry/Age Rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Documents nav page stub with a real, generic table driven by `doc_partitions`/`doc_columns`/`doc_rows`, showing Expired/Warning/OK date-expiry status and the Vehicle Documents 8-year age rule, with every cell auto-saving on edit (no Save step).

**Architecture:** A server component (`documents/page.tsx`) bundle-fetches partitions+columns+rows+`warn_days` and passes them to a client component that renders a vertical-tabs partition switcher (matching `/settings`) over a generic `DocumentsTable`. Each cell is type-dispatched (`text`/`number`/`date`) and auto-saves through a debounced hook calling one of two new server actions. A new Postgres RPC function (`set_doc_row_value`) does a race-free jsonb merge for cell writes. Pure, fully-unit-tested functions compute expiry/age status buckets; two new `Badge` tones render them.

**Tech Stack:** Next.js App Router (server + client components), Supabase Postgres (RPC via `.rpc()`), shadcn/ui `Tabs`/`Table`/`Badge`/`Checkbox`/`Input`, Vitest + Testing Library, `date-fns` (new dependency, approved by user) for date-difference/age math.

## Global Constraints

- No schema changes beyond the one additive RPC function `set_doc_row_value` (approved in the design doc) — every other table already exists from sub-plan 1.
- All 4 tables' RLS already matches the shipments role matrix; do not touch RLS in this sub-plan.
- Money/quantity-shaped cell values are stored/read as JSON strings inside `doc_rows.values` — no float arithmetic on them here (this sub-plan does no computation over `number`-typed columns beyond passthrough display/edit).
- `warnDays = 0` must be a legal, correctly-handled value meaning "disable the warning window" — this fixes a named POC bug; do not special-case `0` as falsy anywhere in status logic.
- Role gating: only `admin` and `user` may edit cells (write actions + interactive inputs); `other` sees fully static/read-only cells. This matches the RLS matrix already shipped.
- No comments restating what code does; only comment non-obvious invariants (e.g. why a debounce timer exists, why jsonb merge avoids clobbering).
- Every new module/function gets a test in the same task — do not defer.
- Work directly on `master`, no worktrees/branches (repo is pre-production per CLAUDE.md).

---

## Task 1: `set_doc_row_value` RPC migration + status/expiry pure logic

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (append function near other functions, e.g. after `current_user_role()`, and note it in the Phase 4 sub-plan 2 comment block near the doc tables)
- Modify: `package.json` (add `date-fns` dependency)
- Create: `src/lib/documents/expiry-status.ts`
- Create: `src/lib/documents/expiry-status.test.ts`
- Create: `src/lib/documents/vehicle-age-status.ts`
- Create: `src/lib/documents/vehicle-age-status.test.ts`

**Interfaces:**
- Produces: `bucketExpiryStatus(dateValue: string, warnDays: number): "expired" | "warning" | "ok" | "none"`
- Produces: `bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): "expired" | "warning" | "ok" | "none"`
- Produces (SQL): `set_doc_row_value(p_row_id uuid, p_key text, p_value text) returns void` — callable via `supabase.rpc("set_doc_row_value", { p_row_id, p_key, p_value })` from Task 3.

- [ ] **Step 1: Append the RPC function to the migration**

Add this immediately after the existing `current_user_role()` function definition (so all reusable SQL functions stay grouped), and add a one-line comment above the Documents table block referencing it:

```sql
create function set_doc_row_value(p_row_id uuid, p_key text, p_value text)
returns void
language sql
as $$
  update doc_rows set values = values || jsonb_build_object(p_key, p_value) where id = p_row_id;
$$;
```

This is additive-only (no existing statement changes) — safe to append to the single pre-production migration file per this repo's migration policy.

- [ ] **Step 2: Apply the migration to the live Supabase project**

Use the `mcp__supabase__apply_migration` tool (or `supabase db push` if working against local CLI — check which the project already uses by looking for a `supabase/config.toml` local setup; sub-plan 1 already applied its migration the same way, follow that precedent) to add just this new function. Confirm with `mcp__supabase__list_tables` / a quick `select routine_name from information_schema.routines where routine_name = 'set_doc_row_value';`-style check that it exists.

- [ ] **Step 3: Add the `date-fns` dependency**

Run: `npm install date-fns`
This adds it to `package.json` `dependencies`. No other config changes needed — it's pure ESM/CJS-dual, tree-shakeable, no polyfills required.

- [ ] **Step 4: Write the failing tests for `bucketExpiryStatus`**

```ts
// src/lib/documents/expiry-status.test.ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { bucketExpiryStatus } from "./expiry-status";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

describe("bucketExpiryStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'none' for a blank date", () => {
    expect(bucketExpiryStatus("", 30)).toBe("none");
  });

  it("returns 'none' for an unparseable date", () => {
    expect(bucketExpiryStatus("not-a-date", 30)).toBe("none");
  });

  it("returns 'expired' for a date strictly before today", () => {
    expect(bucketExpiryStatus("2026-08-14", 30)).toBe("expired");
  });

  it("returns 'warning' for today itself", () => {
    expect(bucketExpiryStatus("2026-08-15", 30)).toBe("warning");
  });

  it("returns 'warning' for exactly warnDays days out (inclusive)", () => {
    expect(bucketExpiryStatus("2026-09-14", 30)).toBe("warning");
  });

  it("returns 'ok' for one day beyond warnDays", () => {
    expect(bucketExpiryStatus("2026-09-15", 30)).toBe("ok");
  });

  it("never returns 'warning' when warnDays is 0, even for today", () => {
    expect(bucketExpiryStatus("2026-08-15", 0)).toBe("ok");
  });

  it("still returns 'expired' when warnDays is 0 and the date is in the past", () => {
    expect(bucketExpiryStatus("2026-08-14", 0)).toBe("expired");
  });
});
```

- [ ] **Step 5: Run the test to verify it fails**

Run: `npm test -- src/lib/documents/expiry-status.test.ts`
Expected: FAIL — `expiry-status.ts` does not exist yet.

- [ ] **Step 6: Implement `bucketExpiryStatus`**

```ts
// src/lib/documents/expiry-status.ts
import { differenceInCalendarDays, isValid, parseISO, startOfDay } from "date-fns";

export type DocumentDateStatus = "expired" | "warning" | "ok" | "none";

function parseDateOnly(value: string): Date | null {
  if (value.trim().length === 0) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function bucketExpiryStatus(dateValue: string, warnDays: number): DocumentDateStatus {
  const targetDate = parseDateOnly(dateValue);
  if (targetDate === null) return "none";

  const daysUntilTarget = differenceInCalendarDays(targetDate, startOfDay(new Date()));

  if (daysUntilTarget < 0) return "expired";
  if (warnDays > 0 && daysUntilTarget <= warnDays) return "warning";
  return "ok";
}
```

- [ ] **Step 7: Run the test to verify it passes**

Run: `npm test -- src/lib/documents/expiry-status.test.ts`
Expected: PASS (all 8 cases)

- [ ] **Step 8: Write the failing tests for `bucketVehicleAgeStatus`**

```ts
// src/lib/documents/vehicle-age-status.test.ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { bucketVehicleAgeStatus } from "./vehicle-age-status";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

describe("bucketVehicleAgeStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'none' for a blank regDate", () => {
    expect(bucketVehicleAgeStatus("", false)).toBe("none");
  });

  it("returns 'none' for an unparseable regDate", () => {
    expect(bucketVehicleAgeStatus("garbage", false)).toBe("none");
  });

  it("returns 'none' when ignoreAge is true, regardless of how old the vehicle is", () => {
    expect(bucketVehicleAgeStatus("2000-01-01", true)).toBe("none");
  });

  it("returns 'ok' for a vehicle well under 8 years old", () => {
    expect(bucketVehicleAgeStatus("2024-08-15", false)).toBe("ok");
  });

  it("returns 'warning' within 3 months of turning 8 years old", () => {
    // 2026-08-15 minus 7y9m = 2018-11-15
    expect(bucketVehicleAgeStatus("2018-11-15", false)).toBe("warning");
  });

  it("returns 'expired' at exactly 8 years old", () => {
    expect(bucketVehicleAgeStatus("2018-08-15", false)).toBe("expired");
  });

  it("returns 'expired' for a vehicle well over 8 years old", () => {
    expect(bucketVehicleAgeStatus("2010-01-01", false)).toBe("expired");
  });
});
```

- [ ] **Step 9: Run the test to verify it fails**

Run: `npm test -- src/lib/documents/vehicle-age-status.test.ts`
Expected: FAIL — `vehicle-age-status.ts` does not exist yet.

- [ ] **Step 10: Implement `bucketVehicleAgeStatus`**

```ts
// src/lib/documents/vehicle-age-status.ts
import { addMonths, addYears, isValid, parseISO } from "date-fns";
import type { DocumentDateStatus } from "./expiry-status";

const VEHICLE_AGE_EXPIRED_THRESHOLD_YEARS = 8;
const VEHICLE_AGE_WARNING_WINDOW_MONTHS = 3;

function parseDateOnly(value: string): Date | null {
  if (value.trim().length === 0) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): DocumentDateStatus {
  if (ignoreAge) return "none";

  const regDate = parseDateOnly(regDateValue);
  if (regDate === null) return "none";

  const today = new Date();
  const expiredAtDate = addYears(regDate, VEHICLE_AGE_EXPIRED_THRESHOLD_YEARS);
  const warningStartsAtDate = addMonths(expiredAtDate, -VEHICLE_AGE_WARNING_WINDOW_MONTHS);

  if (today >= expiredAtDate) return "expired";
  if (today >= warningStartsAtDate) return "warning";
  return "ok";
}
```

Using `addYears`/`addMonths` on the calendar date (rather than an average-days-per-year approximation) matches the spec's "8 years old" / "3 months before turning 8" language exactly and correctly handles leap years and variable month lengths.

- [ ] **Step 11: Run the test to verify it passes**

Run: `npm test -- src/lib/documents/vehicle-age-status.test.ts`
Expected: PASS (all 7 cases)

- [ ] **Step 12: Commit**

```bash
git add package.json package-lock.json supabase/migrations/0001_phase1_shipments_and_config.sql src/lib/documents/expiry-status.ts src/lib/documents/expiry-status.test.ts src/lib/documents/vehicle-age-status.ts src/lib/documents/vehicle-age-status.test.ts
git commit -m "feat: add set_doc_row_value RPC and expiry/vehicle-age status logic"
```

---

## Task 2: Badge tones for expired/warning status

**Files:**
- Modify: `src/components/ui/badge.tsx`

**Interfaces:**
- Consumes: nothing new.
- Produces: `badgeVariants` gains `"expired"` and `"warning"` variants, usable as `<Badge variant="expired">` / `<Badge variant="warning">`, consumed by Task 5's `document-cell.tsx`.

- [ ] **Step 1: Add the two variants**

In `src/components/ui/badge.tsx`, inside the `variants.variant` object, add two entries alongside the existing `paid`/`partial`/`pending` dot-badge tones (same visual family — dot + soft background):

```ts
        expired:
          "border-transparent bg-destructive/20 text-destructive rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
        warning:
          "border-transparent bg-chart-2/20 text-chart-2 rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
```

Check `src/app/style-guide/page.tsx` (or the app's Tailwind theme config) first to confirm `chart-2` renders as an amber/orange tone in this theme — if it doesn't, use the closest existing amber-toned CSS variable already defined in the theme instead of introducing a new one.

- [ ] **Step 2: Manually verify in the style guide**

Run: `npm run dev`, open `/style-guide`, and if that page doesn't already render every badge variant, temporarily add `<Badge variant="expired">Expired</Badge>` and `<Badge variant="warning">Warning</Badge>` there to eyeball both light and dark themes. Revert the temporary style-guide addition after checking (unless the page already systematically lists all variants, in which case leave the new ones listed).

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/badge.tsx
git commit -m "feat: add expired/warning badge tones for document status"
```

---

## Task 3: Data layer — bundle fetch + two server actions

**Files:**
- Create: `src/lib/supabase/queries/documents.ts`
- Create: `src/lib/supabase/queries/documents.test.ts`
- Create: `src/lib/actions/update-doc-cell.ts`
- Create: `src/lib/actions/update-doc-cell.test.ts`
- Create: `src/lib/actions/update-doc-row-ignore-age.ts`
- Create: `src/lib/actions/update-doc-row-ignore-age.test.ts`
- Create: `src/lib/constants/documents.ts`

**Interfaces:**
- Consumes: `NOT_AUTHORIZED_ERROR` from `@/lib/constants/shipment`, `getCurrentProfile` from `@/lib/auth/get-current-profile`, `hasRole` from `@/lib/auth/has-role`, `USER_ROLE_ADMIN`/`USER_ROLE_USER` from `@/lib/constants/auth`, `createSupabaseServerClient` from `@/lib/supabase/server`.
- Produces:
  - `type DocColumnType = "text" | "number" | "date"`
  - `interface DocColumn { id: string; key: string; label: string; type: DocColumnType; sortOrder: number }`
  - `interface DocRow { id: string; values: Record<string, string>; ignoreAge: boolean }`
  - `interface DocPartition { id: string; name: string; sortOrder: number; ageColumn: string | null; columns: DocColumn[]; rows: DocRow[] }`
  - `getDocPartitionsWithData(): Promise<{ partitions: DocPartition[]; warnDays: number }>` — consumed by Task 4's `documents/page.tsx`.
  - `updateDocCellValue({ rowId, columnKey, value }: { rowId: string; columnKey: string; value: string }): Promise<{ success: true } | { success: false; error: string }>` — consumed by Task 6's autosave hook.
  - `updateDocRowIgnoreAge({ rowId, ignoreAge }: { rowId: string; ignoreAge: boolean }): Promise<{ success: true } | { success: false; error: string }>` — consumed by Task 5's `ignore-age-cell.tsx`.
  - Constants: `DOC_PARTITIONS_TABLE = "doc_partitions"`, `DOC_COLUMNS_TABLE = "doc_columns"`, `DOC_ROWS_TABLE = "doc_rows"`, `APP_SETTINGS_TABLE = "app_settings"`, `WARN_DAYS_SETTING_KEY = "warn_days"`, `DEFAULT_WARN_DAYS = 30`, `SET_DOC_ROW_VALUE_RPC = "set_doc_row_value"`.

- [ ] **Step 1: Add shared constants**

```ts
// src/lib/constants/documents.ts
export const DOC_PARTITIONS_TABLE = "doc_partitions";
export const DOC_COLUMNS_TABLE = "doc_columns";
export const DOC_ROWS_TABLE = "doc_rows";
export const APP_SETTINGS_TABLE = "app_settings";
export const WARN_DAYS_SETTING_KEY = "warn_days";
export const DEFAULT_WARN_DAYS = 30;
export const SET_DOC_ROW_VALUE_RPC = "set_doc_row_value";

export const DOC_CELL_WRITE_ALLOWED_ROLES = ["admin", "user"] as const;

export const UPDATE_DOC_CELL_ACTION_LOG_LABEL = "update_doc_cell";
export const UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL = "update_doc_row_ignore_age";
```

Note: `DOC_CELL_WRITE_ALLOWED_ROLES` is declared as plain strings here (not imported role constants) only to avoid a circular-looking import in this constants file; Tasks below import `USER_ROLE_ADMIN`/`USER_ROLE_USER` directly from `@/lib/constants/auth` instead of using this array, so this constant is unused — **do not add it**. Skip that line; only add the table/key/RPC constants and the two log-label constants above.

- [ ] **Step 2: Write the failing test for `getDocPartitionsWithData`**

```ts
// src/lib/supabase/queries/documents.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";

const mockPartitionsOrder = vi.fn();
const mockPartitionsIs = vi.fn(() => ({ order: mockPartitionsOrder }));
const mockPartitionsSelect = vi.fn(() => ({ is: mockPartitionsIs }));

const mockColumnsOrder = vi.fn();
const mockColumnsIs = vi.fn(() => ({ order: mockColumnsOrder }));
const mockColumnsSelect = vi.fn(() => ({ is: mockColumnsIs }));

const mockRowsOrder = vi.fn();
const mockRowsIs = vi.fn(() => ({ order: mockRowsOrder }));
const mockRowsSelect = vi.fn(() => ({ is: mockRowsIs }));

const mockSettingsMaybeSingle = vi.fn();
const mockSettingsEq = vi.fn(() => ({ maybeSingle: mockSettingsMaybeSingle }));
const mockSettingsSelect = vi.fn(() => ({ eq: mockSettingsEq }));

const mockFrom = vi.fn((table: string) => {
  if (table === "doc_partitions") return { select: mockPartitionsSelect };
  if (table === "doc_columns") return { select: mockColumnsSelect };
  if (table === "doc_rows") return { select: mockRowsSelect };
  if (table === "app_settings") return { select: mockSettingsSelect };
  throw new Error(`unexpected table ${table}`);
});

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getDocPartitionsWithData", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockPartitionsOrder.mockReset();
    mockColumnsOrder.mockReset();
    mockRowsOrder.mockReset();
    mockSettingsMaybeSingle.mockReset();

    mockPartitionsOrder.mockResolvedValue({
      data: [{ id: "p1", name: "Vehicle Documents", sort_order: 1, age_column: "regDate" }],
      error: null,
    });
    mockColumnsOrder.mockResolvedValue({
      data: [{ id: "c1", partition_id: "p1", key: "regDate", label: "Reg. Date", type: "date", sort_order: 1 }],
      error: null,
    });
    mockRowsOrder.mockResolvedValue({
      data: [{ id: "r1", partition_id: "p1", values: { regDate: "2020-01-01" }, ignore_age: false }],
      error: null,
    });
    mockSettingsMaybeSingle.mockResolvedValue({ data: { value: "45" }, error: null });
  });

  it("assembles partitions with nested columns and rows, and parses warnDays as a number", async () => {
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(45);
    expect(result.partitions).toEqual([
      {
        id: "p1",
        name: "Vehicle Documents",
        sortOrder: 1,
        ageColumn: "regDate",
        columns: [{ id: "c1", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 1 }],
        rows: [{ id: "r1", values: { regDate: "2020-01-01" }, ignoreAge: false }],
      },
    ]);
  });

  it("falls back to the default warnDays when app_settings has no row", async () => {
    mockSettingsMaybeSingle.mockResolvedValue({ data: null, error: null });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(30);
  });

  it("correctly parses a warnDays value of '0' as the number 0, not the fallback", async () => {
    mockSettingsMaybeSingle.mockResolvedValue({ data: { value: "0" }, error: null });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.warnDays).toBe(0);
  });

  it("only includes rows belonging to their own partition", async () => {
    mockPartitionsOrder.mockResolvedValue({
      data: [
        { id: "p1", name: "Vehicle Documents", sort_order: 1, age_column: "regDate" },
        { id: "p2", name: "DSC", sort_order: 2, age_column: null },
      ],
      error: null,
    });
    mockColumnsOrder.mockResolvedValue({
      data: [
        { id: "c1", partition_id: "p1", key: "regDate", label: "Reg. Date", type: "date", sort_order: 1 },
        { id: "c2", partition_id: "p2", key: "expiryDate", label: "Expiry", type: "date", sort_order: 1 },
      ],
      error: null,
    });
    mockRowsOrder.mockResolvedValue({
      data: [
        { id: "r1", partition_id: "p1", values: {}, ignore_age: false },
        { id: "r2", partition_id: "p2", values: {}, ignore_age: false },
      ],
      error: null,
    });
    const { getDocPartitionsWithData } = await import("./documents");

    const result = await getDocPartitionsWithData();

    expect(result.partitions.find((p) => p.id === "p1")?.rows.map((r) => r.id)).toEqual(["r1"]);
    expect(result.partitions.find((p) => p.id === "p2")?.columns.map((c) => c.id)).toEqual(["c2"]);
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm test -- src/lib/supabase/queries/documents.test.ts`
Expected: FAIL — `documents.ts` does not exist yet.

- [ ] **Step 4: Implement `getDocPartitionsWithData`**

```ts
// src/lib/supabase/queries/documents.ts
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  APP_SETTINGS_TABLE,
  DEFAULT_WARN_DAYS,
  DOC_COLUMNS_TABLE,
  DOC_PARTITIONS_TABLE,
  DOC_ROWS_TABLE,
  WARN_DAYS_SETTING_KEY,
} from "@/lib/constants/documents";

export type DocColumnType = "text" | "number" | "date";

export interface DocColumn {
  id: string;
  key: string;
  label: string;
  type: DocColumnType;
  sortOrder: number;
}

export interface DocRow {
  id: string;
  values: Record<string, string>;
  ignoreAge: boolean;
}

export interface DocPartition {
  id: string;
  name: string;
  sortOrder: number;
  ageColumn: string | null;
  columns: DocColumn[];
  rows: DocRow[];
}

type PartitionRecord = { id: string; name: string; sort_order: number; age_column: string | null };
type ColumnRecord = {
  id: string;
  partition_id: string;
  key: string;
  label: string;
  type: DocColumnType;
  sort_order: number;
};
type RowRecord = { id: string; partition_id: string; values: Record<string, string>; ignore_age: boolean };

export async function getDocPartitionsWithData(): Promise<{ partitions: DocPartition[]; warnDays: number }> {
  const supabase = await createSupabaseServerClient();

  const [partitionsResult, columnsResult, rowsResult, warnDaysResult] = await Promise.all([
    supabase.from(DOC_PARTITIONS_TABLE).select("*").is("deleted_at", null).order("sort_order"),
    supabase.from(DOC_COLUMNS_TABLE).select("*").is("deleted_at", null).order("sort_order"),
    supabase.from(DOC_ROWS_TABLE).select("*").is("deleted_at", null).order("created_at"),
    supabase.from(APP_SETTINGS_TABLE).select("value").eq("key", WARN_DAYS_SETTING_KEY).maybeSingle(),
  ]);

  const partitionRecords = (partitionsResult.data ?? []) as PartitionRecord[];
  const columnRecords = (columnsResult.data ?? []) as ColumnRecord[];
  const rowRecords = (rowsResult.data ?? []) as RowRecord[];
  const warnDaysValue = warnDaysResult.data?.value;
  const warnDays = warnDaysValue !== undefined && warnDaysValue !== null ? Number(warnDaysValue) : DEFAULT_WARN_DAYS;

  const partitions: DocPartition[] = partitionRecords.map((partition) => ({
    id: partition.id,
    name: partition.name,
    sortOrder: partition.sort_order,
    ageColumn: partition.age_column,
    columns: columnRecords
      .filter((column) => column.partition_id === partition.id)
      .map((column) => ({
        id: column.id,
        key: column.key,
        label: column.label,
        type: column.type,
        sortOrder: column.sort_order,
      })),
    rows: rowRecords
      .filter((row) => row.partition_id === partition.id)
      .map((row) => ({ id: row.id, values: row.values ?? {}, ignoreAge: row.ignore_age })),
  }));

  return { partitions, warnDays };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test -- src/lib/supabase/queries/documents.test.ts`
Expected: PASS (all 4 cases)

- [ ] **Step 6: Write the failing test for `updateDocCellValue`**

```ts
// src/lib/actions/update-doc-cell.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockRpc = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ rpc: mockRpc })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("updateDocCellValue", () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("calls the RPC with the row id, key, and value on success", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRpc.mockResolvedValue({ error: null });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(mockRpc).toHaveBeenCalledWith("set_doc_row_value", {
      p_row_id: "row-1",
      p_key: "fitness",
      p_value: "2027-01-01",
    });
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the RPC call errors", async () => {
    mockRpc.mockResolvedValue({ error: { message: "boom", code: "XX000" } });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "Could not save the value. Please try again." });
  });
});
```

- [ ] **Step 7: Run the test to verify it fails**

Run: `npm test -- src/lib/actions/update-doc-cell.test.ts`
Expected: FAIL — `update-doc-cell.ts` does not exist yet.

- [ ] **Step 8: Implement `updateDocCellValue`**

```ts
// src/lib/actions/update-doc-cell.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import { SET_DOC_ROW_VALUE_RPC, UPDATE_DOC_CELL_ACTION_LOG_LABEL } from "@/lib/constants/documents";

const DOC_CELL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const UPDATE_DOC_CELL_ERROR_WRITE_FAILED = "Could not save the value. Please try again.";

export type UpdateDocCellResult = { success: true } | { success: false; error: string };

export async function updateDocCellValue({
  rowId,
  columnKey,
  value,
}: {
  rowId: string;
  columnKey: string;
  value: string;
}): Promise<UpdateDocCellResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_CELL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc(SET_DOC_ROW_VALUE_RPC, {
    p_row_id: rowId,
    p_key: columnKey,
    p_value: value,
  });

  if (error) {
    console.error(
      JSON.stringify({
        action: UPDATE_DOC_CELL_ACTION_LOG_LABEL,
        rowId,
        columnKey,
        actorId: profile.id,
        error: error.message,
        errorCode: error.code,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_DOC_CELL_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
```

- [ ] **Step 9: Run the test to verify it passes**

Run: `npm test -- src/lib/actions/update-doc-cell.test.ts`
Expected: PASS (all 4 cases)

- [ ] **Step 10: Write the failing test for `updateDocRowIgnoreAge`**

```ts
// src/lib/actions/update-doc-row-ignore-age.test.ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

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

describe("updateDocRowIgnoreAge", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockUpdate.mockClear();
    mockEq.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("updates ignore_age on success", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(mockFrom).toHaveBeenCalledWith("doc_rows");
    expect(mockUpdate).toHaveBeenCalledWith({ ignore_age: true });
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update errors", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom", code: "XX000" } });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: false });

    expect(result).toEqual({ success: false, error: "Could not save the value. Please try again." });
  });
});
```

- [ ] **Step 11: Run the test to verify it fails**

Run: `npm test -- src/lib/actions/update-doc-row-ignore-age.test.ts`
Expected: FAIL — `update-doc-row-ignore-age.ts` does not exist yet.

- [ ] **Step 12: Implement `updateDocRowIgnoreAge`**

```ts
// src/lib/actions/update-doc-row-ignore-age.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import { DOC_ROWS_TABLE, UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL } from "@/lib/constants/documents";

const DOC_CELL_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
const UPDATE_DOC_ROW_IGNORE_AGE_ERROR_WRITE_FAILED = "Could not save the value. Please try again.";

export type UpdateDocRowIgnoreAgeResult = { success: true } | { success: false; error: string };

export async function updateDocRowIgnoreAge({
  rowId,
  ignoreAge,
}: {
  rowId: string;
  ignoreAge: boolean;
}): Promise<UpdateDocRowIgnoreAgeResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, DOC_CELL_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(DOC_ROWS_TABLE).update({ ignore_age: ignoreAge }).eq("id", rowId);

  if (error) {
    console.error(
      JSON.stringify({
        action: UPDATE_DOC_ROW_IGNORE_AGE_ACTION_LOG_LABEL,
        rowId,
        actorId: profile.id,
        error: error.message,
        errorCode: error.code,
        timestamp: new Date().toISOString(),
      }),
    );
    return { success: false, error: UPDATE_DOC_ROW_IGNORE_AGE_ERROR_WRITE_FAILED };
  }

  return { success: true };
}
```

- [ ] **Step 13: Run the test to verify it passes**

Run: `npm test -- src/lib/actions/update-doc-row-ignore-age.test.ts`
Expected: PASS (all 4 cases)

- [ ] **Step 14: Commit**

```bash
git add src/lib/constants/documents.ts src/lib/supabase/queries/documents.ts src/lib/supabase/queries/documents.test.ts src/lib/actions/update-doc-cell.ts src/lib/actions/update-doc-cell.test.ts src/lib/actions/update-doc-row-ignore-age.ts src/lib/actions/update-doc-row-ignore-age.test.ts
git commit -m "feat: add Documents data layer (bundle fetch + cell/ignore-age server actions)"
```

---

## Task 4: Auto-save hook

**Files:**
- Create: `src/hooks/use-doc-cell-autosave.ts`
- Create: `src/hooks/use-doc-cell-autosave.test.ts`

**Interfaces:**
- Consumes: `updateDocCellValue` from `@/lib/actions/update-doc-cell` (Task 3), `toast` from `"sonner"` (already a dependency, used elsewhere per `src/components/entries/import-data-dialog.tsx` etc.).
- Produces: `useDocCellAutosave({ rowId, columnKey, initialValue, debounceMs, rowLabel, columnLabel }: { rowId: string; columnKey: string; initialValue: string; debounceMs: number; rowLabel: string; columnLabel: string }): { value: string; status: "idle" | "saving" | "saved" | "error"; onChange: (nextValue: string) => void; commitNow: (nextValue: string) => void }` — consumed by Task 5's `document-cell.tsx` and `ignore-age-cell.tsx` (the checkbox uses `commitNow` directly with a boolean coerced to string, skipping the debounce timer).

- [ ] **Step 1: Write the failing test**

```ts
// src/hooks/use-doc-cell-autosave.test.ts
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

const mockUpdateDocCellValue = vi.fn();
vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: (...args: unknown[]) => mockUpdateDocCellValue(...args),
}));

const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("useDocCellAutosave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockUpdateDocCellValue.mockReset();
    mockUpdateDocCellValue.mockResolvedValue({ success: true });
    mockToastError.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates local value immediately on change without saving yet", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2027-01-01"));

    expect(result.current.value).toBe("2027-01-01");
    expect(mockUpdateDocCellValue).not.toHaveBeenCalled();
  });

  it("fires the save call once the debounce timer elapses", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2027-01-01"));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledTimes(1);
    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({
      rowId: "row-1",
      columnKey: "fitness",
      value: "2027-01-01",
    });
  });

  it("restarts the debounce timer on rapid successive keystrokes, saving only once", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    act(() => result.current.onChange("2"));
    act(() => vi.advanceTimersByTime(300));
    act(() => result.current.onChange("20"));
    await act(async () => {
      vi.advanceTimersByTime(500);
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledTimes(1);
    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({ rowId: "row-1", columnKey: "fitness", value: "20" });
  });

  it("commitNow saves immediately without waiting for the debounce timer", async () => {
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "regDate",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Reg. Date",
      }),
    );

    await act(async () => {
      result.current.commitNow("2020-01-01");
    });

    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({
      rowId: "row-1",
      columnKey: "regDate",
      value: "2020-01-01",
    });
  });

  it("shows an error toast naming the row and column when the save fails", async () => {
    mockUpdateDocCellValue.mockResolvedValue({ success: false, error: "boom" });
    const { useDocCellAutosave } = await import("./use-doc-cell-autosave");
    const { result } = renderHook(() =>
      useDocCellAutosave({
        rowId: "row-1",
        columnKey: "fitness",
        initialValue: "",
        debounceMs: 500,
        rowLabel: "MH04KF8754",
        columnLabel: "Fitness",
      }),
    );

    await act(async () => {
      result.current.commitNow("2027-01-01");
    });

    expect(result.current.status).toBe("error");
    expect(mockToastError).toHaveBeenCalledWith('Could not save "Fitness" for MH04KF8754');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- src/hooks/use-doc-cell-autosave.test.ts`
Expected: FAIL — `use-doc-cell-autosave.ts` does not exist yet.

- [ ] **Step 3: Implement `useDocCellAutosave`**

```ts
// src/hooks/use-doc-cell-autosave.ts
"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { updateDocCellValue } from "@/lib/actions/update-doc-cell";

export type DocCellSaveStatus = "idle" | "saving" | "saved" | "error";

const SAVED_STATUS_RESET_DELAY_MS = 1500;

type UseDocCellAutosaveOptions = {
  rowId: string;
  columnKey: string;
  initialValue: string;
  debounceMs: number;
  rowLabel: string;
  columnLabel: string;
};

export function useDocCellAutosave({
  rowId,
  columnKey,
  initialValue,
  debounceMs,
  rowLabel,
  columnLabel,
}: UseDocCellAutosaveOptions) {
  const [value, setValue] = useState(initialValue);
  const [status, setStatus] = useState<DocCellSaveStatus>("idle");
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      if (savedResetTimer.current) clearTimeout(savedResetTimer.current);
    };
  }, []);

  async function save(nextValue: string) {
    setStatus("saving");
    const result = await updateDocCellValue({ rowId, columnKey, value: nextValue });

    if (!result.success) {
      setStatus("error");
      toast.error(`Could not save "${columnLabel}" for ${rowLabel}`);
      return;
    }

    setStatus("saved");
    savedResetTimer.current = setTimeout(() => setStatus("idle"), SAVED_STATUS_RESET_DELAY_MS);
  }

  function onChange(nextValue: string) {
    setValue(nextValue);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      void save(nextValue);
    }, debounceMs);
  }

  function commitNow(nextValue: string) {
    setValue(nextValue);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    void save(nextValue);
  }

  return { value, status, onChange, commitNow };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- src/hooks/use-doc-cell-autosave.test.ts`
Expected: PASS (all 5 cases)

- [ ] **Step 5: Commit**

```bash
git add src/hooks/use-doc-cell-autosave.ts src/hooks/use-doc-cell-autosave.test.ts
git commit -m "feat: add debounced auto-save hook for document cells"
```

---

## Task 5: Cell components (`DocumentCell`, `IgnoreAgeCell`)

**Files:**
- Create: `src/components/documents/document-cell.tsx`
- Create: `src/components/documents/document-cell.test.tsx`
- Create: `src/components/documents/ignore-age-cell.tsx`
- Create: `src/components/documents/ignore-age-cell.test.tsx`
- Create: `src/lib/constants/documents-ui.ts`

**Interfaces:**
- Consumes: `useDocCellAutosave` (Task 4), `bucketExpiryStatus`/`DocumentDateStatus` (Task 1), `bucketVehicleAgeStatus` (Task 1), `Badge` (Task 2), `Input`/`Checkbox` (existing shadcn components), `DocColumn`/`DocColumnType` types (Task 3), `updateDocRowIgnoreAge` (Task 3).
- Produces:
  - `DocumentCell({ row, column, isAgeColumn, warnDays, editable, rowLabel }: { row: DocRow; column: DocColumn; isAgeColumn: boolean; warnDays: number; editable: boolean; rowLabel: string }): JSX.Element` — consumed by Task 6's `documents-table.tsx`.
  - `IgnoreAgeCell({ row, editable }: { row: DocRow; editable: boolean }): JSX.Element` — consumed by Task 6's `documents-table.tsx`.
  - `DOC_CELL_DEBOUNCE_MS = 500` in `src/lib/constants/documents-ui.ts`, plus `DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | undefined>` and `DOCUMENT_STATUS_LABEL: Record<DocumentDateStatus, string>` mirroring the `BILLING_STATUS_BADGE_VARIANT`/`BILLING_STATUS_LABEL` pattern in `src/lib/constants/status.ts`.

- [ ] **Step 1: Add UI constants**

```ts
// src/lib/constants/documents-ui.ts
import type { DocumentDateStatus } from "@/lib/documents/expiry-status";

export const DOC_CELL_DEBOUNCE_MS = 500;

export const DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | undefined> = {
  expired: "expired",
  warning: "warning",
  ok: undefined,
  none: undefined,
};

export const DOCUMENT_STATUS_LABEL: Record<DocumentDateStatus, string> = {
  expired: "Expired",
  warning: "Warning",
  ok: "OK",
  none: "",
};
```

- [ ] **Step 2: Write the failing tests for `DocumentCell`**

```tsx
// src/components/documents/document-cell.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentCell } from "./document-cell";
import type { DocColumn, DocRow } from "@/lib/supabase/queries/documents";

const mockUpdateDocCellValue = vi.fn();
vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: (...args: unknown[]) => mockUpdateDocCellValue(...args),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const dateColumn: DocColumn = { id: "c1", key: "fitness", label: "Fitness", type: "date", sortOrder: 1 };
const ageColumn: DocColumn = { id: "c2", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 1 };
const textColumn: DocColumn = { id: "c3", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 };

function buildRow(values: Record<string, string>, ignoreAge = false): DocRow {
  return { id: "row-1", values, ignoreAge };
}

describe("DocumentCell", () => {
  beforeEach(() => {
    mockUpdateDocCellValue.mockReset();
    mockUpdateDocCellValue.mockResolvedValue({ success: true });
  });

  it("shows an Expired badge for a past date on a plain date column", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2020-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("shows no status badge for a date well outside the warning window", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2099-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByText("Expired")).not.toBeInTheDocument();
    expect(screen.queryByText("Warning")).not.toBeInTheDocument();
  });

  it("uses the vehicle-age badge, not the plain-expiry badge, on the age column", () => {
    render(
      <DocumentCell
        row={buildRow({ regDate: "2010-01-01" }, false)}
        column={ageColumn}
        isAgeColumn
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("shows no badge on the age column when ignoreAge is true, even for a very old date", () => {
    render(
      <DocumentCell
        row={buildRow({ regDate: "2000-01-01" }, true)}
        column={ageColumn}
        isAgeColumn
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByText("Expired")).not.toBeInTheDocument();
  });

  it("renders a plain input with no badge for a text column", () => {
    render(
      <DocumentCell
        row={buildRow({ registrationNo: "MH04KF8754" })}
        column={textColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByDisplayValue("MH04KF8754")).toBeInTheDocument();
  });

  it("renders static text with no input when not editable", () => {
    render(
      <DocumentCell
        row={buildRow({ registrationNo: "MH04KF8754" })}
        column={textColumn}
        isAgeColumn={false}
        warnDays={30}
        editable={false}
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
  });

  it("saves the new value once a date input changes", async () => {
    const user = userEvent.setup();
    render(
      <DocumentCell
        row={buildRow({ fitness: "" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        rowLabel="MH04KF8754"
      />,
    );

    const input = screen.getByLabelText(/fitness/i, { exact: false }) ?? screen.getByDisplayValue("");
    await user.type(input, "2027-01-01");
    input.blur();

    expect(mockUpdateDocCellValue).toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `npm test -- src/components/documents/document-cell.test.tsx`
Expected: FAIL — `document-cell.tsx` does not exist yet.

- [ ] **Step 4: Implement `DocumentCell`**

```tsx
// src/components/documents/document-cell.tsx
"use client";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  rowLabel: string;
};

export function DocumentCell({ row, column, isAgeColumn, warnDays, editable, rowLabel }: DocumentCellProps) {
  const initialValue = row.values[column.key] ?? "";
  const { value, status, onChange, commitNow } = useDocCellAutosave({
    rowId: row.id,
    columnKey: column.key,
    initialValue,
    debounceMs: DOC_CELL_DEBOUNCE_MS,
    rowLabel,
    columnLabel: column.label,
  });

  if (!editable) {
    return <span className="text-[13px]">{initialValue}</span>;
  }

  if (column.type === "date") {
    const dateStatus = isAgeColumn
      ? bucketVehicleAgeStatus(value, row.ignoreAge)
      : bucketExpiryStatus(value, warnDays);
    const badgeVariant = DOCUMENT_STATUS_BADGE_VARIANT[dateStatus];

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
      </div>
    );
  }

  return (
    <Input
      type={column.type === "number" ? "number" : "text"}
      aria-label={column.label}
      value={value}
      className={cn("h-8", status === "error" && "border-destructive")}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm test -- src/components/documents/document-cell.test.tsx`
Expected: PASS (all 7 cases). If the date-input query needs adjusting because jsdom's `<input type="date">` doesn't support `userEvent.type` well, switch that one assertion to `fireEvent.change(input, { target: { value: "2027-01-01" } })` from `@testing-library/react` instead — follow whichever pattern `entry-form-group-*.test.tsx` already uses for date inputs in this repo (check `src/components/entries/entry-form-group-shipment-vehicle.test.tsx` for precedent before deciding).

- [ ] **Step 6: Write the failing tests for `IgnoreAgeCell`**

```tsx
// src/components/documents/ignore-age-cell.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { IgnoreAgeCell } from "./ignore-age-cell";
import type { DocRow } from "@/lib/supabase/queries/documents";

const mockUpdateDocRowIgnoreAge = vi.fn();
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: (...args: unknown[]) => mockUpdateDocRowIgnoreAge(...args),
}));

function buildRow(ignoreAge: boolean): DocRow {
  return { id: "row-1", values: {}, ignoreAge };
}

describe("IgnoreAgeCell", () => {
  beforeEach(() => {
    mockUpdateDocRowIgnoreAge.mockReset();
    mockUpdateDocRowIgnoreAge.mockResolvedValue({ success: true });
  });

  it("renders checked when the row's ignoreAge is true", () => {
    render(<IgnoreAgeCell row={buildRow(true)} editable />);
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("renders unchecked when the row's ignoreAge is false", () => {
    render(<IgnoreAgeCell row={buildRow(false)} editable />);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("saves immediately on toggle, no debounce", async () => {
    const user = userEvent.setup();
    render(<IgnoreAgeCell row={buildRow(false)} editable />);

    await user.click(screen.getByRole("checkbox"));

    expect(mockUpdateDocRowIgnoreAge).toHaveBeenCalledWith({ rowId: "row-1", ignoreAge: true });
  });

  it("renders no interactive checkbox when not editable", () => {
    render(<IgnoreAgeCell row={buildRow(true)} editable={false} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 7: Run the test to verify it fails**

Run: `npm test -- src/components/documents/ignore-age-cell.test.tsx`
Expected: FAIL — `ignore-age-cell.tsx` does not exist yet.

- [ ] **Step 8: Implement `IgnoreAgeCell`**

```tsx
// src/components/documents/ignore-age-cell.tsx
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
};

export function IgnoreAgeCell({ row, editable }: IgnoreAgeCellProps) {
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

  return <Checkbox checked={ignoreAge} onCheckedChange={handleCheckedChange} aria-label="Ignore Age" />;
}
```

- [ ] **Step 9: Run the test to verify it passes**

Run: `npm test -- src/components/documents/ignore-age-cell.test.tsx`
Expected: PASS (all 4 cases)

- [ ] **Step 10: Commit**

```bash
git add src/lib/constants/documents-ui.ts src/components/documents/document-cell.tsx src/components/documents/document-cell.test.tsx src/components/documents/ignore-age-cell.tsx src/components/documents/ignore-age-cell.test.tsx
git commit -m "feat: add DocumentCell and IgnoreAgeCell components"
```

---

## Task 6: `DocumentsTable`

**Files:**
- Create: `src/components/documents/documents-table.tsx`
- Create: `src/components/documents/documents-table.test.tsx`

**Interfaces:**
- Consumes: `DocumentCell`, `IgnoreAgeCell` (Task 5), `DocPartition`/`DocColumn`/`DocRow` types (Task 3), `Table`/`TableHeader`/`TableBody`/`TableRow`/`TableHead`/`TableCell` (existing `@/components/ui/table`).
- Produces: `DocumentsTable({ partition, warnDays, editable }: { partition: DocPartition; warnDays: number; editable: boolean }): JSX.Element` — consumed by Task 7's `documents-page-client.tsx`.

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/documents/documents-table.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTable } from "./documents-table";
import type { DocPartition } from "@/lib/supabase/queries/documents";

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const dscPartition: DocPartition = {
  id: "p1",
  name: "DSC",
  sortOrder: 1,
  ageColumn: null,
  columns: [
    { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
    { id: "c2", key: "name", label: "Name", type: "text", sortOrder: 2 },
    { id: "c3", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 3 },
  ],
  rows: [
    { id: "r1", values: { srNo: "1", name: "Director A", expiryDate: "2027-01-01" }, ignoreAge: false },
    { id: "r2", values: { srNo: "2", name: "Director B", expiryDate: "2020-01-01" }, ignoreAge: false },
  ],
};

const vehiclePartition: DocPartition = {
  id: "p2",
  name: "Vehicle Documents",
  sortOrder: 2,
  ageColumn: "regDate",
  columns: [
    { id: "c4", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 },
    { id: "c5", key: "regDate", label: "Reg. Date / Age", type: "date", sortOrder: 2 },
  ],
  rows: [{ id: "r3", values: { registrationNo: "MH04KF8754", regDate: "2010-01-01" }, ignoreAge: false }],
};

describe("DocumentsTable", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders one header column per doc_columns entry, in sort order", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable />);

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual(["SR", "Name", "Expiry Date"]);
  });

  it("renders one row per doc_rows entry", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable />);

    expect(screen.getAllByRole("row")).toHaveLength(3); // 1 header + 2 data rows
  });

  it("does not render an Ignore Age column when the partition has no age_column", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable />);

    expect(screen.queryByText("Ignore Age")).not.toBeInTheDocument();
  });

  it("renders a pinned Ignore Age column when the partition has an age_column", () => {
    render(<DocumentsTable partition={vehiclePartition} warnDays={30} editable />);

    expect(screen.getByText("Ignore Age")).toBeInTheDocument();
  });

  it("renders every cell as static text, with no inputs, when not editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable={false} />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- src/components/documents/documents-table.test.tsx`
Expected: FAIL — `documents-table.tsx` does not exist yet.

- [ ] **Step 3: Implement `DocumentsTable`**

```tsx
// src/components/documents/documents-table.tsx
"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentCell } from "./document-cell";
import { IgnoreAgeCell } from "./ignore-age-cell";
import type { DocPartition } from "@/lib/supabase/queries/documents";

const IGNORE_AGE_COLUMN_LABEL = "Ignore Age";
const FALLBACK_ROW_LABEL = "this row";

type DocumentsTableProps = {
  partition: DocPartition;
  warnDays: number;
  editable: boolean;
};

function resolveRowLabel(partition: DocPartition, rowValues: Record<string, string>): string {
  const firstTextColumn = partition.columns.find((column) => column.type === "text");
  if (!firstTextColumn) return FALLBACK_ROW_LABEL;
  const value = rowValues[firstTextColumn.key];
  return value && value.trim().length > 0 ? value : FALLBACK_ROW_LABEL;
}

export function DocumentsTable({ partition, warnDays, editable }: DocumentsTableProps) {
  const hasAgeColumn = partition.ageColumn !== null;

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {partition.columns.map((column) => (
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
            </TableRow>
          </TableHeader>
          <TableBody>
            {partition.rows.map((row) => (
              <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                {partition.columns.map((column) => (
                  <TableCell key={column.id}>
                    <DocumentCell
                      row={row}
                      column={column}
                      isAgeColumn={column.key === partition.ageColumn}
                      warnDays={warnDays}
                      editable={editable}
                      rowLabel={resolveRowLabel(partition, row.values)}
                    />
                  </TableCell>
                ))}
                {hasAgeColumn && (
                  <TableCell>
                    <IgnoreAgeCell row={row} editable={editable} />
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- src/components/documents/documents-table.test.tsx`
Expected: PASS (all 5 cases)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx
git commit -m "feat: add generic DocumentsTable component"
```

---

## Task 7: `DocumentsPageClient` (partition tabs)

**Files:**
- Create: `src/components/documents/documents-page-client.tsx`
- Create: `src/components/documents/documents-page-client.test.tsx`

**Interfaces:**
- Consumes: `DocumentsTable` (Task 6), `DocPartition` type (Task 3), `Tabs`/`TabsList`/`TabsTrigger`/`TabsContent` (existing `@/components/ui/tabs`), `cn` from `@/lib/utils`.
- Produces: `DocumentsPageClient({ partitions, warnDays, editable }: { partitions: DocPartition[]; warnDays: number; editable: boolean }): JSX.Element` — consumed by Task 8's `documents/page.tsx`.

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/documents/documents-page-client.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocumentsPageClient } from "./documents-page-client";
import type { DocPartition } from "@/lib/supabase/queries/documents";

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const partitions: DocPartition[] = [
  {
    id: "p1",
    name: "Vehicle Documents",
    sortOrder: 1,
    ageColumn: "regDate",
    columns: [{ id: "c1", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 }],
    rows: [
      { id: "r1", values: { registrationNo: "MH04KF8754" }, ignoreAge: false },
      { id: "r2", values: { registrationNo: "MH04KF9999" }, ignoreAge: false },
    ],
  },
  {
    id: "p2",
    name: "DSC",
    sortOrder: 2,
    ageColumn: null,
    columns: [{ id: "c2", key: "name", label: "Name", type: "text", sortOrder: 1 }],
    rows: [{ id: "r3", values: { name: "Director A" }, ignoreAge: false }],
  },
];

describe("DocumentsPageClient", () => {
  it("renders one tab per partition with a row-count badge", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable />);

    expect(screen.getByRole("tab", { name: /Vehicle Documents/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /DSC/ })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument(); // Vehicle Documents row count
    expect(screen.getByText("1")).toBeInTheDocument(); // DSC row count
  });

  it("defaults to showing the first partition's table", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable />);

    expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
  });

  it("switches the visible table when a different tab is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable />);

    await user.click(screen.getByRole("tab", { name: /DSC/ }));

    expect(screen.getByText("Director A")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- src/components/documents/documents-page-client.test.tsx`
Expected: FAIL — `documents-page-client.tsx` does not exist yet.

- [ ] **Step 3: Implement `DocumentsPageClient`**

Mirror `src/components/settings/settings-page-client.tsx`'s vertical-tabs structure exactly (same classes), swapping vocabularies for partitions:

```tsx
// src/components/documents/documents-page-client.tsx
"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PanelSectionCard } from "@/components/entries/panel-section-card";
import { DocumentsTable } from "./documents-table";
import type { DocPartition } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentsPageClientProps = {
  partitions: DocPartition[];
  warnDays: number;
  editable: boolean;
};

export function DocumentsPageClient({ partitions, warnDays, editable }: DocumentsPageClientProps) {
  const [activePartitionId, setActivePartitionId] = useState(partitions[0]?.id ?? "");

  return (
    <Tabs
      value={activePartitionId}
      onValueChange={setActivePartitionId}
      orientation="vertical"
      className="flex-row items-start gap-4"
    >
      <TabsList className="h-fit w-52 shrink-0 flex-col items-stretch gap-px rounded-none border border-border bg-card p-0">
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

      {partitions.map((partition) => (
        <TabsContent key={partition.id} value={partition.id} className="min-w-0">
          <PanelSectionCard icon={FileText} title={partition.name} meta={`${partition.rows.length} rows`}>
            <DocumentsTable partition={partition} warnDays={warnDays} editable={editable} />
          </PanelSectionCard>
        </TabsContent>
      ))}
    </Tabs>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- src/components/documents/documents-page-client.test.tsx`
Expected: PASS (all 3 cases)

- [ ] **Step 5: Commit**

```bash
git add src/components/documents/documents-page-client.tsx src/components/documents/documents-page-client.test.tsx
git commit -m "feat: add DocumentsPageClient with vertical partition tabs"
```

---

## Task 8: Wire up `documents/page.tsx`

**Files:**
- Modify: `src/app/(shell)/documents/page.tsx`
- Create: `src/app/(shell)/documents/documents-page.test.tsx`

**Interfaces:**
- Consumes: `getDocPartitionsWithData` (Task 3), `getCurrentProfile`/`hasRole` (existing), `USER_ROLE_ADMIN`/`USER_ROLE_USER` (existing), `DocumentsPageClient` (Task 7).
- Produces: default export `DocumentsPage` (server component), replacing the current stub — no other module depends on this file's internals.

- [ ] **Step 1: Write the failing test**

Follow the `src/app/(shell)/dashboard/dashboard-page.test.tsx` precedent for testing an async server component (read that file first for the exact mocking shape used in this repo, then mirror it):

```tsx
// src/app/(shell)/documents/documents-page.test.tsx
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_USER } from "@/lib/constants/auth";

const mockGetDocPartitionsWithData = vi.fn();
vi.mock("@/lib/supabase/queries/documents", () => ({
  getDocPartitionsWithData: () => mockGetDocPartitionsWithData(),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

describe("DocumentsPage", () => {
  beforeEach(() => {
    mockGetDocPartitionsWithData.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockGetDocPartitionsWithData.mockResolvedValue({
      partitions: [
        {
          id: "p1",
          name: "Vehicle Documents",
          sortOrder: 1,
          ageColumn: "regDate",
          columns: [{ id: "c1", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 }],
          rows: [{ id: "r1", values: { registrationNo: "MH04KF8754" }, ignoreAge: false }],
        },
      ],
      warnDays: 30,
    });
  });

  it("renders the fetched partition's data", async () => {
    const { default: DocumentsPage } = await import("./page");
    render(await DocumentsPage());

    expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
  });

  it("renders editable cells for a 'user' role", async () => {
    const { default: DocumentsPage } = await import("./page");
    render(await DocumentsPage());

    expect(screen.getByDisplayValue("MH04KF8754")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- "src/app/(shell)/documents/documents-page.test.tsx"`
Expected: FAIL — the page still renders the "Coming in Phase 4." stub.

- [ ] **Step 3: Implement the page**

```tsx
// src/app/(shell)/documents/page.tsx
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

  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight">Documents</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Track expiry and renewal dates for vehicle documents, insurance, and other business records
        </p>
      </div>
      <DocumentsPageClient partitions={partitions} warnDays={warnDays} editable={editable} />
    </div>
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- "src/app/(shell)/documents/documents-page.test.tsx"`
Expected: PASS (both cases)

- [ ] **Step 5: Commit**

```bash
git add "src/app/(shell)/documents/page.tsx" "src/app/(shell)/documents/documents-page.test.tsx"
git commit -m "feat: wire up the Documents page with the real partition table"
```

---

## Task 9: Full-suite verification and manual smoke test

**Files:** none (verification only).

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: all tests pass, including every test added in Tasks 1-8 and all pre-existing tests (no regressions).

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 3: Manual smoke test in the browser**

Run: `npm run dev`, then as an `admin`- or `user`-role account:
- Open `/documents`. Confirm the Vehicle Documents tab is active by default and shows all 43 seeded rows with the "Ignore Age" column.
- Confirm `regDate` cells show age-based Expired/Warning/OK, not plain expiry.
- Edit a text cell (e.g. `chassisNo`); confirm it debounces (no save until you pause typing ~500ms) and a brief "saved" indication appears.
- Edit a date cell (e.g. `fitness`); confirm it saves immediately on change with no debounce delay, and the badge updates live.
- Toggle "Ignore Age" on a row with an expired `regDate`; confirm the badge disappears immediately.
- Switch to DSC, Company Insurance, Personal Insurance, Fixed Deposits tabs; confirm each renders its own column set and row count (Fixed Deposits should show an empty table, 0 rows).
- Reload the page after edits; confirm all saved values persisted.
- Log in as an `other`-role account (or simulate via a test profile) and confirm every cell renders as static text with no inputs or checkboxes.
- Set `warn_days` to `0` directly in Supabase (`update app_settings set value = '0' where key = 'warn_days'`) and reload; confirm only Expired/OK badges appear, never Warning, then restore it to `30`.

- [ ] **Step 4: Report results**

No commit for this task — it's verification only. If any step in Steps 1-3 fails, fix the underlying issue in the relevant earlier task's files and re-run this task's checks before considering the plan complete.

---

## Explicitly out of scope (per design doc)

- Add Row / Add Column / Add Partition UI and actions.
- Soft-delete / role-gated delete for doc rows.
- App-wide alert banner and Documents nav badge aggregation.
- Any UI for changing `warn_days` itself.
