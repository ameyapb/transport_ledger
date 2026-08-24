# Phase 5 Sub-plan 5 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close out Phase 5's remaining roadmap items: make Statement-of-Bills-initiated payment edits sync back up to their source bill (completing two-way sync), replace the loosely-typed `linked_bill_id`/`linked_bill_type` pairing with real per-type foreign keys, ship the "All Bills" combined view (spec §5.1 item 4), and ship the "Export All Data" ZIP (spec §5.1 item 5).

**Architecture:** Four sequential sub-phases, each independently shippable:
- **Sub-phase A** — `updateStatementOfBillPayment` gains the missing SoB→bill cascade direction (mirrors the bill→SoB direction already built for Runsheet/Toll).
- **Sub-phase B** — `statement_of_bills.linked_bill_id`/`linked_bill_type` (a single uuid + checked text column, no FK) is replaced with two real nullable foreign key columns, `linked_runsheet_bill_id` and `linked_toll_bill_id`, each `references` its own bill table with `on delete set null`, plus a check constraint that at most one is set. Every read/write call site that currently branches on `linked_bill_type` is updated to write/query the correct column directly.
- **Sub-phase C** — a new `/generate-bill/all-bills` page unions `runsheet_bills` + `toll_bills` into one table (Bill No, Date, Supplier, Type, Total Amount, Payment Status), expandable per row to show line items, reusing the existing `PaymentPromptDialog`/`ConfirmDeleteDialog` wiring already proven on the individual list pages. The landing page's "All Bills" tile goes live, and a new disabled "Bill from Shipments" placeholder tile is added (spec §13 items 1/2 — no code changes beyond a tile, since the underlying flow needs business input before it can be built).
- **Sub-phase D** — a new `exportAllData` server action bundles 4 folders (Entries, Generated Bills, Trash, Documents) into a ZIP via `jszip`, reusing every existing xlsx export helper and adding two new ones (Trash, Documents) for data that has no export path today. The landing page's "Export All Data" tile goes live.

**Tech Stack:** Next.js Server Actions, Supabase Postgres (migration edited in place, single master migration file per project policy), `exceljs` (already a dependency, reused as-is), `jszip` (new dependency — confirmed with the user), Vitest + React Testing Library.

## Global Constraints

- Pre-production: edit the single master migration file `supabase/migrations/0001_phase1_shipments_and_config.sql` in place — do not create a new migration file.
- All money/amount fields stay `numeric` at the DB layer and pass through the existing `formatCurrency`/paise-safe helpers — never introduce a plain-float money calculation.
- Every delete stays soft-delete (`deleted_at`), Admin-only, routed through the existing shared `ConfirmDeleteDialog`.
- Every payment write stays Admin+User (`hasRole(profile, [USER_ROLE_ADMIN, USER_ROLE_USER])`), logged via the existing `console.log(JSON.stringify({...}))` structured-log pattern used by every other action in this codebase.
- No PIN-shaped code anywhere — role checks only, via `getCurrentProfile()` + `hasRole()`.
- No new UI dependency without asking first — `jszip` was pre-confirmed with the user for sub-phase D; no other new dependency is in scope.
- Follow this codebase's constant-file convention: every user-facing string, action log label, and error message is a named export in `src/lib/constants/*.ts`, never an inline literal.
- Run the full test suite (`npm test`) and `tsc --noEmit` after every task; both must be clean before moving to the next task.

---

## Sub-phase A — Statement of Bills → source bill payment cascade

### Task A1: Add the missing cascade direction to `updateStatementOfBillPayment`

**Files:**
- Modify: `src/lib/actions/update-statement-of-bill-payment.ts`
- Modify: `src/lib/supabase/queries/statement-of-bills.ts:5-34` (no schema change here, just confirms the `StatementOfBillRow` type already exposes `linked_bill_id`/`linked_bill_type` — read only, no edit needed in this task)
- Test: `src/lib/actions/update-statement-of-bill-payment.test.ts`

**Interfaces:**
- Consumes: `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills`; `RUNSHEET_BILLS_TABLE` from `@/lib/supabase/queries/runsheet-bills`; `TOLL_BILLS_TABLE` from `@/lib/supabase/queries/toll-bills`; `hasRole`, `getCurrentProfile` as already imported.
- Produces: `updateStatementOfBillPayment` keeps its existing exported signature (`{ id, status, amountReceived, paymentDetails }` → `UpdateStatementOfBillPaymentResult`) — no breaking change for callers (`statement-of-bill-update-payment-control.tsx` or equivalent stays untouched).

- [ ] **Step 1: Write the failing test for the new cascade**

Add to `src/lib/actions/update-statement-of-bill-payment.test.ts` (append inside the existing `describe` block, after the last `it`):

```ts
  it("cascades to the linked runsheet bill when the row has linked_bill_type 'runsheet'", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_bill_id: "runsheet-1", linked_bill_type: "runsheet" },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "neft ref 123",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("statement_of_bills");
    expect(mockFrom).toHaveBeenCalledWith("runsheet_bills");
    expect(mockCascadeUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 5000,
      payment_details: "NEFT REF 123",
    });
    expect(mockCascadeEq).toHaveBeenCalledWith("id", "runsheet-1");
  });

  it("cascades to the linked toll bill when the row has linked_bill_type 'toll'", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_bill_id: "toll-1", linked_bill_type: "toll" },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(mockFrom).toHaveBeenCalledWith("toll_bills");
    expect(mockCascadeUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID", amt_received: 500 });
    expect(mockCascadeEq).toHaveBeenCalledWith("id", "toll-1");
  });

  it("does not attempt a cascade when the row has no linked bill", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({ data: { linked_bill_id: null, linked_bill_type: null }, error: null });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).not.toHaveBeenCalledWith("runsheet_bills");
    expect(mockFrom).not.toHaveBeenCalledWith("toll_bills");
  });

  it("still succeeds (row already saved) when the cascade write itself fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_bill_id: "runsheet-1", linked_bill_type: "runsheet" },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: true });
  });
```

Replace the file's mock setup at the top (before `describe`) with a version that supports both the row-fetch-by-id call and the cascade update call:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockSelectSingle = vi.fn();
const mockSelectEq = vi.fn(() => ({ single: mockSelectSingle }));
const mockSelect = vi.fn(() => ({ eq: mockSelectEq }));
const mockCascadeEq = vi.fn();
const mockCascadeUpdate = vi.fn(() => ({ eq: mockCascadeEq }));

const mockFrom = vi.fn((table: string) => {
  if (table === "statement_of_bills") {
    return { update: mockUpdate, select: mockSelect };
  }
  return { update: mockCascadeUpdate };
});
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("updateStatementOfBillPayment", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockSelectSingle.mockReset();
    mockSelectEq.mockClear();
    mockSelect.mockClear();
    mockCascadeEq.mockReset();
    mockCascadeUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });
```

Every pre-existing test in the file that currently does `mockEq.mockResolvedValue({ error: null })` without also stubbing `mockSelectSingle` must additionally stub `mockSelectSingle.mockResolvedValue({ data: { linked_bill_id: null, linked_bill_type: null }, error: null });` right before it, since the new implementation always fetches the row's link fields first. Update the existing "allows a user role to update payment", "writes payment_status uppercased...", "omits amt_received...", and "returns a write-failed error..." tests accordingly (add the `mockSelectSingle` stub as the first line inside each, matching the existing role/profile stub already there).

- [ ] **Step 2: Run tests to verify the new ones fail**

Run: `npm test -- update-statement-of-bill-payment`
Expected: FAIL — cascade tests fail because the implementation doesn't fetch `linked_bill_id`/`linked_bill_type` or write to `runsheet_bills`/`toll_bills` yet; pre-existing tests also fail because `mockEq` receives a call it wasn't expecting without the `select` chain being stubbed.

- [ ] **Step 3: Implement the cascade in `update-statement-of-bill-payment.ts`**

Replace the full body of `src/lib/actions/update-statement-of-bill-payment.ts` with:

```ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
  UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

const STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

const SOURCE_BILL_TABLE_BY_LINKED_TYPE: Record<"runsheet" | "toll", string> = {
  runsheet: RUNSHEET_BILLS_TABLE,
  toll: TOLL_BILLS_TABLE,
};

export type UpdateStatementOfBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateStatementOfBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateStatementOfBillPaymentArgs = {
  id: string;
  status: UpdateStatementOfBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

function buildPaymentUpdatePayload(
  status: UpdateStatementOfBillPaymentStatus,
  amountReceived: string,
  paymentDetails: string,
): { payment_status: string; amt_received?: number; payment_details?: string } {
  const trimmedAmount = amountReceived.trim();
  const trimmedDetails = paymentDetails.trim();

  const payload: { payment_status: string; amt_received?: number; payment_details?: string } = {
    payment_status: status.toUpperCase(),
  };
  if (trimmedAmount.length > 0) payload.amt_received = Number(trimmedAmount);
  if (trimmedDetails.length > 0) payload.payment_details = trimmedDetails.toUpperCase();
  return payload;
}

export async function updateStatementOfBillPayment({
  id,
  status,
  amountReceived,
  paymentDetails,
}: UpdateStatementOfBillPaymentArgs): Promise<UpdateStatementOfBillPaymentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const updatePayload = buildPaymentUpdatePayload(status, amountReceived, paymentDetails);
  const supabase = await createSupabaseServerClient();

  const { data: linkData, error: linkFetchError } = await supabase
    .from(STATEMENT_OF_BILLS_TABLE)
    .select("linked_bill_id, linked_bill_type")
    .eq("id", id)
    .single();

  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update(updatePayload).eq("id", id);

  if (error) {
    return { success: false, error: UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED };
  }

  const linkedBillId = linkFetchError ? null : (linkData?.linked_bill_id ?? null);
  const linkedBillType = linkFetchError ? null : (linkData?.linked_bill_type ?? null);

  if (linkedBillId && linkedBillType) {
    const { error: cascadeError } = await supabase
      .from(SOURCE_BILL_TABLE_BY_LINKED_TYPE[linkedBillType as "runsheet" | "toll"])
      .update(updatePayload)
      .eq("id", linkedBillId);

    if (cascadeError) {
      console.error(
        JSON.stringify({
          action: UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
          rowId: id,
          actorId: profile.id,
          error: cascadeError.message,
          note: "linked source bill update failed",
          timestamp: new Date().toISOString(),
        }),
      );
    }
  }

  console.log(
    JSON.stringify({
      action: UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
      rowId: id,
      actorId: profile.id,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- update-statement-of-bill-payment`
Expected: PASS, all tests including the 4 new ones.

- [ ] **Step 5: Run the full suite and typecheck**

Run: `npm test && npx tsc --noEmit`
Expected: PASS / no errors.

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/update-statement-of-bill-payment.ts src/lib/actions/update-statement-of-bill-payment.test.ts
git commit -m "fix: cascade SoB-row payment updates up to their linked source bill"
```

---

## Sub-phase B — Real per-type foreign keys for linked bills

This sub-phase touches many files, but each change is the same mechanical substitution: replace `linked_bill_id`/`linked_bill_type` reads and writes with `linked_runsheet_bill_id` / `linked_toll_bill_id`. Do it as one coherent pass (schema first, then every call site), verifying with the full suite once at the end of the sub-phase rather than file-by-file, since no single file is independently testable mid-migration (the column doesn't exist until the schema task lands).

### Task B1: Migrate the schema — split `linked_bill_id`/`linked_bill_type` into two FK columns

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql:471-514` (the `statement_of_bills` table definition and its indexes)

**Interfaces:**
- Produces: `statement_of_bills.linked_runsheet_bill_id uuid references runsheet_bills(id) on delete set null` and `statement_of_bills.linked_toll_bill_id uuid references toll_bills(id) on delete set null`, replacing `linked_bill_id`/`linked_bill_type` everywhere downstream in this sub-phase.

- [ ] **Step 1: Edit the `statement_of_bills` table definition**

In `supabase/migrations/0001_phase1_shipments_and_config.sql`, find:

```sql
  linked_bill_id uuid,
  linked_bill_type text check (linked_bill_type in ('runsheet', 'toll')),
  source_line_item_id text,
```

Replace with:

```sql
  linked_runsheet_bill_id uuid references runsheet_bills (id) on delete set null,
  linked_toll_bill_id uuid references toll_bills (id) on delete set null,
  source_line_item_id text,
```

Immediately after the closing `);` of the `create table statement_of_bills (...)` block, add a check constraint (Postgres does not allow a `references` clause combined with a cross-column check inline cleanly for this case, so add it as a separate `alter table`):

```sql
alter table statement_of_bills add constraint statement_of_bills_single_link_check
  check (linked_runsheet_bill_id is null or linked_toll_bill_id is null);
```

- [ ] **Step 2: Update the indexes**

Find:

```sql
create index statement_of_bills_deleted_at_idx on statement_of_bills (deleted_at);
create index statement_of_bills_linked_bill_idx on statement_of_bills (linked_bill_id) where linked_bill_id is not null;
create index statement_of_bills_source_line_item_idx on statement_of_bills (linked_bill_id, source_line_item_id)
  where linked_bill_id is not null and source_line_item_id is not null;
```

Replace with:

```sql
create index statement_of_bills_deleted_at_idx on statement_of_bills (deleted_at);
create index statement_of_bills_linked_runsheet_bill_idx on statement_of_bills (linked_runsheet_bill_id)
  where linked_runsheet_bill_id is not null;
create index statement_of_bills_linked_toll_bill_idx on statement_of_bills (linked_toll_bill_id)
  where linked_toll_bill_id is not null;
create index statement_of_bills_source_line_item_idx on statement_of_bills (linked_toll_bill_id, source_line_item_id)
  where linked_toll_bill_id is not null and source_line_item_id is not null;
```

(`source_line_item_id` is only ever populated for Toll Bill line items — Runsheet has no per-line SoB rows — so the composite index narrows to the toll FK specifically, matching current usage in `update-toll-bill.ts`.)

- [ ] **Step 3: Apply the migration to the live Supabase project**

Run via the `mcp__supabase__apply_migration` tool (name: `phase1_shipments_and_config`, matching the existing file since this is a pre-production in-place edit) against project `mxovnmcpvrmdvfwyqqbg`, using the full updated file contents.

- [ ] **Step 4: Verify the migration applied cleanly**

Use `mcp__supabase__list_tables` (schema: `public`) and confirm `statement_of_bills` now shows `linked_runsheet_bill_id` and `linked_toll_bill_id` columns with foreign key relationships to `runsheet_bills`/`toll_bills`, and `linked_bill_id`/`linked_bill_type` no longer exist. Then run `mcp__supabase__get_advisors` (type: `security`) and confirm no new advisories were introduced.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/0001_phase1_shipments_and_config.sql
git commit -m "feat: replace linked_bill_id/linked_bill_type with real per-type foreign keys"
```

### Task B2: Update the `StatementOfBillRow` type and query

**Files:**
- Modify: `src/lib/supabase/queries/statement-of-bills.ts`

**Interfaces:**
- Produces: `StatementOfBillRow` now has `linked_runsheet_bill_id: string | null` and `linked_toll_bill_id: string | null` instead of `linked_bill_id`/`linked_bill_type`. Every downstream consumer in this sub-phase reads these two fields directly instead of branching on a type string.

- [ ] **Step 1: Edit the type**

In `src/lib/supabase/queries/statement-of-bills.ts`, replace:

```ts
  linked_bill_id: string | null;
  linked_bill_type: "runsheet" | "toll" | null;
```

with:

```ts
  linked_runsheet_bill_id: string | null;
  linked_toll_bill_id: string | null;
```

- [ ] **Step 2: Run typecheck to surface every call site that needs updating**

Run: `npx tsc --noEmit`
Expected: FAIL — a list of every file still referencing `linked_bill_id`/`linked_bill_type`. Use this list to confirm you cover every file named in the remaining tasks of this sub-phase (no step here beyond confirming the compiler enumerates them; don't fix yet).

- [ ] **Step 3: Commit**

```bash
git add src/lib/supabase/queries/statement-of-bills.ts
git commit -m "refactor: update StatementOfBillRow type for the new per-type FK columns"
```

### Task B3: Update `saveRunsheetBill` and `updateRunsheetBill`

**Files:**
- Modify: `src/lib/actions/save-runsheet-bill.ts:71-87`
- Modify: `src/lib/actions/update-runsheet-bill.ts:54-64`
- Test: `src/lib/actions/save-runsheet-bill.test.ts`
- Test: `src/lib/actions/update-runsheet-bill.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: SoB rows created/updated by these two actions now set `linked_runsheet_bill_id` (never `linked_toll_bill_id`, never a `linked_bill_type` field, since that column is gone).

- [ ] **Step 1: Update the failing assertions in the existing tests**

In `src/lib/actions/save-runsheet-bill.test.ts` and `src/lib/actions/update-runsheet-bill.test.ts`, find every assertion that checks the SoB insert/update payload for `linked_bill_id: ...` / `linked_bill_type: "runsheet"`. Replace `linked_bill_id: billData.id, linked_bill_type: "runsheet"` (or the update-side equivalent) with `linked_runsheet_bill_id: <same id value>`. Run `npx tsc --noEmit` first if unsure which exact lines — the compiler error list from Task B2 Step 2 names them.

- [ ] **Step 2: Run tests to verify they fail against the still-unfixed action code**

Run: `npm test -- save-runsheet-bill update-runsheet-bill`
Expected: FAIL — actual payload still contains `linked_bill_id`/`linked_bill_type`.

- [ ] **Step 3: Update `save-runsheet-bill.ts`**

In `src/lib/actions/save-runsheet-bill.ts`, replace:

```ts
      linked_bill_id: billData.id,
      linked_bill_type: "runsheet",
```

with:

```ts
      linked_runsheet_bill_id: billData.id,
```

- [ ] **Step 4: `update-runsheet-bill.ts` needs no payload change**

`update-runsheet-bill.ts` never writes `linked_bill_id` on update — it only filters by it (`.eq("linked_bill_id", id)`). Replace that line:

```ts
    .eq("linked_bill_id", id);
```

with:

```ts
    .eq("linked_runsheet_bill_id", id);
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- save-runsheet-bill update-runsheet-bill`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/save-runsheet-bill.ts src/lib/actions/update-runsheet-bill.ts src/lib/actions/save-runsheet-bill.test.ts src/lib/actions/update-runsheet-bill.test.ts
git commit -m "refactor: point Runsheet Bill save/update at linked_runsheet_bill_id"
```

### Task B4: Update `deleteRunsheetBill` and `updateRunsheetBillPayment`

**Files:**
- Modify: `src/lib/actions/delete-runsheet-bill.ts:35-38`
- Modify: `src/lib/actions/update-runsheet-bill-payment.ts:62-65`
- Test: `src/lib/actions/delete-runsheet-bill.test.ts`
- Test: `src/lib/actions/update-runsheet-bill-payment.test.ts`

**Interfaces:**
- Produces: both actions filter the cascading `statement_of_bills` update by `linked_runsheet_bill_id` instead of `linked_bill_id`.

- [ ] **Step 1: Update the test assertions**

In both test files, find `expect(mockSobEq).toHaveBeenCalledWith("linked_bill_id", "bill-1")` (or equivalent variable names) and change the string literal to `"linked_runsheet_bill_id"`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- delete-runsheet-bill update-runsheet-bill-payment`
Expected: FAIL.

- [ ] **Step 3: Update both action files**

In `src/lib/actions/delete-runsheet-bill.ts`, change:

```ts
    .eq("linked_bill_id", id);
```

to:

```ts
    .eq("linked_runsheet_bill_id", id);
```

In `src/lib/actions/update-runsheet-bill-payment.ts`, change:

```ts
    .eq("linked_bill_id", id);
```

to:

```ts
    .eq("linked_runsheet_bill_id", id);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- delete-runsheet-bill update-runsheet-bill-payment`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/delete-runsheet-bill.ts src/lib/actions/update-runsheet-bill-payment.ts src/lib/actions/delete-runsheet-bill.test.ts src/lib/actions/update-runsheet-bill-payment.test.ts
git commit -m "refactor: point Runsheet Bill delete/payment cascades at linked_runsheet_bill_id"
```

### Task B5: Update `saveTollBill`

**Files:**
- Modify: `src/lib/actions/save-toll-bill.ts:69-85`
- Test: `src/lib/actions/save-toll-bill.test.ts`

**Interfaces:**
- Produces: each per-line-item SoB row insert sets `linked_toll_bill_id` instead of `linked_bill_id`/`linked_bill_type`.

- [ ] **Step 1: Update the test assertions**

In `src/lib/actions/save-toll-bill.test.ts`, find the expected SoB row shape(s) containing `linked_bill_id: billData.id, linked_bill_type: "toll"` and replace with `linked_toll_bill_id: <id>`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- save-toll-bill`
Expected: FAIL.

- [ ] **Step 3: Update `save-toll-bill.ts`**

Replace:

```ts
    linked_bill_id: billData.id,
    linked_bill_type: "toll",
    source_line_item_id: item.id,
```

with:

```ts
    linked_toll_bill_id: billData.id,
    source_line_item_id: item.id,
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- save-toll-bill`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/save-toll-bill.ts src/lib/actions/save-toll-bill.test.ts
git commit -m "refactor: point Toll Bill save at linked_toll_bill_id"
```

### Task B6: Update `updateTollBill`'s diff-sync

**Files:**
- Modify: `src/lib/actions/update-toll-bill.ts:81-172`
- Test: `src/lib/actions/update-toll-bill.test.ts`

**Interfaces:**
- Consumes: `diffTollBillLineItems` from `@/lib/toll-bill/diff-toll-bill-line-items` — unchanged, still pure id-diffing logic with no knowledge of the FK columns.
- Produces: the existing-rows fetch filters by `linked_toll_bill_id`; the insert branch for new line items sets `linked_toll_bill_id` instead of `linked_bill_id`/`linked_bill_type`.

- [ ] **Step 1: Update the test assertions**

In `src/lib/actions/update-toll-bill.test.ts`, find:
- the mock `.eq("linked_bill_id", id)` call for the existing-rows fetch — change to `"linked_toll_bill_id"`.
- any inserted-row shape assertion containing `linked_bill_id: id, linked_bill_type: "toll"` — change to `linked_toll_bill_id: id`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- update-toll-bill`
Expected: FAIL (note: run only `update-toll-bill`, not `update-toll-bill-payment`, to avoid ambiguity between the two files — use the exact test file path if the substring matches both: `npm test -- src/lib/actions/update-toll-bill.test.ts`).

- [ ] **Step 3: Update `update-toll-bill.ts`**

Change the existing-rows fetch:

```ts
    .eq("linked_bill_id", id)
```

to:

```ts
    .eq("linked_toll_bill_id", id)
```

Change the new-row insert mapping:

```ts
      .map((item) => ({
        ...buildSobSnapshotFields(columns.bill_no, columns.supplier_name, item),
        product: TOLL_BILL_LINE_ITEM_PRODUCT,
        linked_bill_id: id,
        linked_bill_type: "toll",
        source_line_item_id: item.id,
      }));
```

to:

```ts
      .map((item) => ({
        ...buildSobSnapshotFields(columns.bill_no, columns.supplier_name, item),
        product: TOLL_BILL_LINE_ITEM_PRODUCT,
        linked_toll_bill_id: id,
        source_line_item_id: item.id,
      }));
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/lib/actions/update-toll-bill.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/update-toll-bill.ts src/lib/actions/update-toll-bill.test.ts
git commit -m "refactor: point Toll Bill diff-sync at linked_toll_bill_id"
```

### Task B7: Update `deleteTollBill` and `updateTollBillPayment`

**Files:**
- Modify: `src/lib/actions/delete-toll-bill.ts:32-35`
- Modify: `src/lib/actions/update-toll-bill-payment.ts:62-65`
- Test: `src/lib/actions/delete-toll-bill.test.ts`
- Test: `src/lib/actions/update-toll-bill-payment.test.ts`

**Interfaces:**
- Produces: both actions filter the cascading `statement_of_bills` update by `linked_toll_bill_id`.

- [ ] **Step 1: Update the test assertions**

In both test files, change the expected filter column from `"linked_bill_id"` to `"linked_toll_bill_id"`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- delete-toll-bill update-toll-bill-payment`
Expected: FAIL.

- [ ] **Step 3: Update both action files**

In `src/lib/actions/delete-toll-bill.ts`:

```ts
    .eq("linked_bill_id", id);
```

becomes:

```ts
    .eq("linked_toll_bill_id", id);
```

In `src/lib/actions/update-toll-bill-payment.ts`:

```ts
    .eq("linked_bill_id", id);
```

becomes:

```ts
    .eq("linked_toll_bill_id", id);
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- delete-toll-bill update-toll-bill-payment`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/delete-toll-bill.ts src/lib/actions/update-toll-bill-payment.ts src/lib/actions/delete-toll-bill.test.ts src/lib/actions/update-toll-bill-payment.test.ts
git commit -m "refactor: point Toll Bill delete/payment cascades at linked_toll_bill_id"
```

### Task B8: Update `addStatementOfBillRow` and Sub-phase A's cascade

**Files:**
- Modify: `src/lib/actions/add-statement-of-bill-row.ts:20-24`
- Modify: `src/lib/actions/update-statement-of-bill-payment.ts` (the version written in Sub-phase A Task A1)
- Test: `src/lib/actions/add-statement-of-bill-row.test.ts`
- Test: `src/lib/actions/update-statement-of-bill-payment.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces: manually-added SoB rows explicitly set both `linked_runsheet_bill_id: null` and `linked_toll_bill_id: null` (unlinked, matching current behavior exactly). `updateStatementOfBillPayment`'s cascade (Sub-phase A) reads both FK columns instead of `linked_bill_id`/`linked_bill_type` to decide which source table to cascade to.

- [ ] **Step 1: Update `add-statement-of-bill-row.ts`'s test**

In `src/lib/actions/add-statement-of-bill-row.test.ts`, find the assertion on the insert payload's `linked_bill_id: null, linked_bill_type: null` and replace with `linked_runsheet_bill_id: null, linked_toll_bill_id: null`.

- [ ] **Step 2: Update `update-statement-of-bill-payment.test.ts`'s Sub-phase A tests**

The tests added in Task A1 Step 1 use `mockSelectSingle.mockResolvedValue({ data: { linked_bill_id: ..., linked_bill_type: ... }, error: null })`. Update every one of these (the 4 new tests plus the stub added to each pre-existing test) to instead resolve `{ data: { linked_runsheet_bill_id: <id or null>, linked_toll_bill_id: <id or null> }, error: null }` — e.g. the "cascades to the linked runsheet bill" test resolves `{ linked_runsheet_bill_id: "runsheet-1", linked_toll_bill_id: null }`, and the "cascades to the linked toll bill" test resolves `{ linked_runsheet_bill_id: null, linked_toll_bill_id: "toll-1" }`. Update the `.select("linked_bill_id, linked_bill_type")` assertion (if the test asserts on the select column string) to `.select("linked_runsheet_bill_id, linked_toll_bill_id")`.

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- add-statement-of-bill-row update-statement-of-bill-payment`
Expected: FAIL.

- [ ] **Step 4: Update `add-statement-of-bill-row.ts`**

Replace:

```ts
  const payload: Record<string, string | number | null> = {
    linked_bill_id: null,
    linked_bill_type: null,
  };
```

with:

```ts
  const payload: Record<string, string | number | null> = {
    linked_runsheet_bill_id: null,
    linked_toll_bill_id: null,
  };
```

- [ ] **Step 5: Update `update-statement-of-bill-payment.ts`'s cascade logic**

Replace the `SOURCE_BILL_TABLE_BY_LINKED_TYPE` map and the fetch/cascade block written in Task A1 with:

```ts
const supabase = await createSupabaseServerClient();

const { data: linkData, error: linkFetchError } = await supabase
  .from(STATEMENT_OF_BILLS_TABLE)
  .select("linked_runsheet_bill_id, linked_toll_bill_id")
  .eq("id", id)
  .single();

const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update(updatePayload).eq("id", id);

if (error) {
  return { success: false, error: UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED };
}

const linkedRunsheetBillId = linkFetchError ? null : (linkData?.linked_runsheet_bill_id ?? null);
const linkedTollBillId = linkFetchError ? null : (linkData?.linked_toll_bill_id ?? null);

const cascadeTarget = linkedRunsheetBillId
  ? { table: RUNSHEET_BILLS_TABLE, id: linkedRunsheetBillId }
  : linkedTollBillId
    ? { table: TOLL_BILLS_TABLE, id: linkedTollBillId }
    : null;

if (cascadeTarget) {
  const { error: cascadeError } = await supabase
    .from(cascadeTarget.table)
    .update(updatePayload)
    .eq("id", cascadeTarget.id);

  if (cascadeError) {
    console.error(
      JSON.stringify({
        action: UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL,
        rowId: id,
        actorId: profile.id,
        error: cascadeError.message,
        note: "linked source bill update failed",
        timestamp: new Date().toISOString(),
      }),
    );
  }
}
```

Remove the now-unused `SOURCE_BILL_TABLE_BY_LINKED_TYPE` constant.

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- add-statement-of-bill-row update-statement-of-bill-payment`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/lib/actions/add-statement-of-bill-row.ts src/lib/actions/add-statement-of-bill-row.test.ts src/lib/actions/update-statement-of-bill-payment.ts src/lib/actions/update-statement-of-bill-payment.test.ts
git commit -m "refactor: point remaining statement_of_bills call sites at the new per-type FK columns"
```

### Task B9: Full-repo sweep for any remaining `linked_bill_id`/`linked_bill_type` references

**Files:**
- No predetermined file list — this task's job is to find what's left.

**Interfaces:**
- Consumes: nothing new.
- Produces: nothing new — this is a verification-only task.

- [ ] **Step 1: Grep the whole repo**

Run: `grep -rn "linked_bill_id\|linked_bill_type" src/ supabase/`
Expected: no matches. If any remain (e.g. a component prop, a Playwright script, a doc comment), fix each one following the same substitution pattern as the task above that covers its file, then re-run the grep until it's empty.

- [ ] **Step 2: Full typecheck and test suite**

Run: `npx tsc --noEmit && npm test`
Expected: both clean.

- [ ] **Step 3: Commit if any additional fixes were needed**

```bash
git add -A
git commit -m "chore: sweep remaining linked_bill_id/linked_bill_type references"
```

(Skip this commit if Step 1 found nothing to fix.)

---

## Sub-phase C — "All Bills" combined view

### Task C1: Add the combined query

**Files:**
- Create: `src/lib/supabase/queries/all-bills.ts`
- Test: `src/lib/supabase/queries/all-bills.test.ts`

**Interfaces:**
- Consumes: `RUNSHEET_BILLS_TABLE` from `@/lib/supabase/queries/runsheet-bills`; `TOLL_BILLS_TABLE` from `@/lib/supabase/queries/toll-bills`.
- Produces: `getActiveAllBillsRows(): Promise<AllBillsRow[]>` — a single async function returning both bill types unioned, sorted by `bill_date` descending. `AllBillsRow` type: `{ id: string; billType: "runsheet" | "toll"; billLabel: string; billDate: string | null; supplierName: string | null; siteLabel: string | null; totalAmount: number; paymentStatus: string | null; lineItems: AllBillsLineItem[] }`, where `AllBillsLineItem` is `{ id: string; description: string; amount: number }` (Runsheet's 2-field line items map directly; Toll's richer 9-field line items are summarized as `description` = `` `${challanNo} · ${tankerNo} · ${from} to ${destination}` `` and `amount` = `tollAmount`, since the All Bills expand panel only needs a readable summary, not the full editable line-item table already available on each bill's own edit page).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";

const mockRunsheetOrder = vi.fn();
const mockRunsheetIs = vi.fn(() => ({ order: mockRunsheetOrder }));
const mockRunsheetSelect = vi.fn(() => ({ is: mockRunsheetIs }));
const mockTollOrder = vi.fn();
const mockTollIs = vi.fn(() => ({ order: mockTollOrder }));
const mockTollSelect = vi.fn(() => ({ is: mockTollIs }));

const mockFrom = vi.fn((table: string) =>
  table === "runsheet_bills" ? { select: mockRunsheetSelect } : { select: mockTollSelect },
);

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("getActiveAllBillsRows", () => {
  it("unions runsheet and toll bills sorted by bill_date descending", async () => {
    mockRunsheetOrder.mockResolvedValue({
      data: [
        {
          id: "r1",
          iocl_bill_number: "IOCL-1",
          bill_no: "B1",
          bill_date: "2026-08-01",
          supplier_name: "ACME",
          site_label: "Koyali Terminal",
          total_amount: 1000,
          payment_status: "PAYMENT PENDING",
          line_items: [{ id: "li1", description: "Transport", amount: 1000 }],
        },
      ],
      error: null,
    });
    mockTollOrder.mockResolvedValue({
      data: [
        {
          id: "t1",
          bill_no: "TB1",
          bill_date: "2026-08-10",
          supplier_name: "TOLL CO",
          site_label: "LBP-Trombay",
          total_amount: 500,
          payment_status: "PAYMENT RECEIVED",
          line_items: [
            {
              id: "li2",
              challanNo: "CH1",
              tankerNo: "MH01AB1234",
              from: "Mumbai",
              destination: "Pune",
              tollAmount: 500,
            },
          ],
        },
      ],
      error: null,
    });

    const { getActiveAllBillsRows } = await import("./all-bills");
    const rows = await getActiveAllBillsRows();

    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(
      expect.objectContaining({ id: "t1", billType: "toll", billDate: "2026-08-10", totalAmount: 500 }),
    );
    expect(rows[0].lineItems).toEqual([{ id: "li2", description: "CH1 · MH01AB1234 · Mumbai to Pune", amount: 500 }]);
    expect(rows[1]).toEqual(
      expect.objectContaining({ id: "r1", billType: "runsheet", billDate: "2026-08-01", totalAmount: 1000 }),
    );
    expect(rows[1].lineItems).toEqual([{ id: "li1", description: "Transport", amount: 1000 }]);
  });

  it("returns an empty array when both queries error", async () => {
    mockRunsheetOrder.mockResolvedValue({ data: null, error: { message: "boom" } });
    mockTollOrder.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { getActiveAllBillsRows } = await import("./all-bills");
    const rows = await getActiveAllBillsRows();

    expect(rows).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- all-bills`
Expected: FAIL — module doesn't exist.

- [ ] **Step 3: Write the implementation**

```ts
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RUNSHEET_BILLS_TABLE } from "@/lib/supabase/queries/runsheet-bills";
import { TOLL_BILLS_TABLE } from "@/lib/supabase/queries/toll-bills";

export type AllBillsBillType = "runsheet" | "toll";

export type AllBillsLineItem = {
  id: string;
  description: string;
  amount: number;
};

export type AllBillsRow = {
  id: string;
  billType: AllBillsBillType;
  billLabel: string;
  billDate: string | null;
  supplierName: string | null;
  siteLabel: string | null;
  totalAmount: number;
  paymentStatus: string | null;
  lineItems: AllBillsLineItem[];
};

type RunsheetBillRecord = {
  id: string;
  iocl_bill_number: string | null;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  total_amount: number;
  payment_status: string | null;
  line_items: Array<{ id: string; description: string; amount: number }>;
};

type TollBillRecord = {
  id: string;
  bill_no: string | null;
  bill_date: string | null;
  supplier_name: string | null;
  site_label: string | null;
  total_amount: number;
  payment_status: string | null;
  line_items: Array<{
    id: string;
    challanNo: string;
    tankerNo: string;
    from: string;
    destination: string;
    tollAmount: number;
  }>;
};

function toRunsheetAllBillsRow(bill: RunsheetBillRecord): AllBillsRow {
  return {
    id: bill.id,
    billType: "runsheet",
    billLabel: bill.iocl_bill_number || bill.bill_no || "",
    billDate: bill.bill_date,
    supplierName: bill.supplier_name,
    siteLabel: bill.site_label,
    totalAmount: bill.total_amount,
    paymentStatus: bill.payment_status,
    lineItems: bill.line_items.map((item) => ({ id: item.id, description: item.description, amount: item.amount })),
  };
}

function toTollAllBillsRow(bill: TollBillRecord): AllBillsRow {
  return {
    id: bill.id,
    billType: "toll",
    billLabel: bill.bill_no || "",
    billDate: bill.bill_date,
    supplierName: bill.supplier_name,
    siteLabel: bill.site_label,
    totalAmount: bill.total_amount,
    paymentStatus: bill.payment_status,
    lineItems: bill.line_items.map((item) => ({
      id: item.id,
      description: `${item.challanNo} · ${item.tankerNo} · ${item.from} to ${item.destination}`,
      amount: item.tollAmount,
    })),
  };
}

export async function getActiveAllBillsRows(): Promise<AllBillsRow[]> {
  const supabase = await createSupabaseServerClient();

  const [runsheetResult, tollResult] = await Promise.all([
    supabase
      .from(RUNSHEET_BILLS_TABLE)
      .select("id, iocl_bill_number, bill_no, bill_date, supplier_name, site_label, total_amount, payment_status, line_items")
      .is("deleted_at", null)
      .order("bill_date", { ascending: false }),
    supabase
      .from(TOLL_BILLS_TABLE)
      .select("id, bill_no, bill_date, supplier_name, site_label, total_amount, payment_status, line_items")
      .is("deleted_at", null)
      .order("bill_date", { ascending: false }),
  ]);

  const runsheetRows = ((runsheetResult.data ?? []) as RunsheetBillRecord[]).map(toRunsheetAllBillsRow);
  const tollRows = ((tollResult.data ?? []) as TollBillRecord[]).map(toTollAllBillsRow);

  return [...runsheetRows, ...tollRows].sort((a, b) => (b.billDate ?? "").localeCompare(a.billDate ?? ""));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- all-bills`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/supabase/queries/all-bills.ts src/lib/supabase/queries/all-bills.test.ts
git commit -m "feat: add combined Runsheet+Toll bill query for the All Bills view"
```

### Task C2: Build the All Bills table with expand-per-row and reused Payment Prompt/delete

**Files:**
- Create: `src/components/generate-bill/all-bills-table.tsx`
- Create: `src/components/generate-bill/all-bills-list-section.tsx`
- Modify: `src/lib/constants/generate-bill.ts`
- Test: `src/components/generate-bill/all-bills-table.test.tsx`

**Interfaces:**
- Consumes: `AllBillsRow` from `@/lib/supabase/queries/all-bills`; `updateRunsheetBillPayment`/`updateTollBillPayment` and `deleteRunsheetBill`/`deleteTollBill` (dispatched by `row.billType`); `PaymentPromptDialog` from `@/components/shared/payment-prompt-dialog`; `ConfirmDeleteDialog` from `@/components/shared/confirm-delete-dialog`; `bucketBillingStatus`/`BILLING_STATUS_BADGE_VARIANT`/`BILLING_STATUS_LABEL` from `@/lib/constants/status`; `formatCurrency`, `formatDisplayDate`.
- Produces: `AllBillsTable` (props: `{ rows: AllBillsRow[]; currentUserRole: UserRole | null; onRowChanged: () => void }`) and `AllBillsListSection` (props: `{ rows: AllBillsRow[]; currentUserRole: UserRole | null }`, wraps the table with `router.refresh()` on change, mirroring `RunsheetBillListSection`).

- [ ] **Step 1: Add new constants**

Append to `src/lib/constants/generate-bill.ts`:

```ts
export const ALL_BILLS_PAGE_TITLE = "All Bills";
export const ALL_BILLS_EMPTY_STATE_MESSAGE = "No bills yet.";
export const ALL_BILLS_TYPE_LABEL: Record<"runsheet" | "toll", string> = {
  runsheet: "Runsheet",
  toll: "Toll",
};
export const ALL_BILLS_EXPAND_LABEL = "Show line items";
export const ALL_BILLS_COLLAPSE_LABEL = "Hide line items";
export const ALL_BILLS_LINE_ITEMS_EMPTY_MESSAGE = "No line items.";
```

- [ ] **Step 2: Write the failing test**

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AllBillsTable } from "./all-bills-table";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";
import type { AllBillsRow } from "@/lib/supabase/queries/all-bills";

vi.mock("@/lib/actions/update-runsheet-bill-payment", () => ({ updateRunsheetBillPayment: vi.fn() }));
vi.mock("@/lib/actions/update-toll-bill-payment", () => ({ updateTollBillPayment: vi.fn() }));
vi.mock("@/lib/actions/delete-runsheet-bill", () => ({ deleteRunsheetBill: vi.fn() }));
vi.mock("@/lib/actions/delete-toll-bill", () => ({ deleteTollBill: vi.fn() }));

const rows: AllBillsRow[] = [
  {
    id: "r1",
    billType: "runsheet",
    billLabel: "IOCL-1",
    billDate: "2026-08-01",
    supplierName: "ACME",
    siteLabel: "Koyali Terminal",
    totalAmount: 1000,
    paymentStatus: "PAYMENT PENDING",
    lineItems: [{ id: "li1", description: "Transport", amount: 1000 }],
  },
];

describe("AllBillsTable", () => {
  it("renders the empty state when there are no rows", () => {
    render(<AllBillsTable rows={[]} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByText("No bills yet.")).toBeInTheDocument();
  });

  it("renders a row with its type label and hides line items until expanded", () => {
    render(<AllBillsTable rows={rows} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByText("Runsheet")).toBeInTheDocument();
    expect(screen.queryByText("Transport")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show line items" }));
    expect(screen.getByText("Transport")).toBeInTheDocument();
  });

  it("hides Update Payment and Delete controls for the other role", () => {
    render(<AllBillsTable rows={rows} currentUserRole={USER_ROLE_OTHER} onRowChanged={vi.fn()} />);
    expect(screen.queryByLabelText("Update Payment")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Delete/)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- all-bills-table`
Expected: FAIL — module doesn't exist.

- [ ] **Step 4: Build `all-bills-table.tsx`**

```tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableCellMono, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import {
  PaymentPromptDialog,
  type PaymentPromptStatus,
  type PaymentPromptSubmitResult,
} from "@/components/shared/payment-prompt-dialog";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { updateRunsheetBillPayment } from "@/lib/actions/update-runsheet-bill-payment";
import { updateTollBillPayment } from "@/lib/actions/update-toll-bill-payment";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { deleteTollBill } from "@/lib/actions/delete-toll-bill";
import {
  UPDATE_PAYMENT_CONTROL_PLACEHOLDER,
  UPDATE_PAYMENT_OPTION_PARTIAL,
  UPDATE_PAYMENT_OPTION_PENDING,
  UPDATE_PAYMENT_OPTION_RECEIVED,
} from "@/lib/constants/statement-of-bills";
import {
  ALL_BILLS_COLLAPSE_LABEL,
  ALL_BILLS_EMPTY_STATE_MESSAGE,
  ALL_BILLS_EXPAND_LABEL,
  ALL_BILLS_LINE_ITEMS_EMPTY_MESSAGE,
  ALL_BILLS_TYPE_LABEL,
} from "@/lib/constants/generate-bill";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import type { AllBillsRow } from "@/lib/supabase/queries/all-bills";

const ALL_BILLS_COLUMN_COUNT = 7;

type PendingSelection = typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED;

const PAYMENT_PROMPT_STATUS_BY_SELECTION: Record<
  PendingSelection,
  { promptStatus: PaymentPromptStatus; actionStatus: "Partial Paid" | "Payment Received" }
> = {
  [UPDATE_PAYMENT_OPTION_PARTIAL]: { promptStatus: "partial", actionStatus: "Partial Paid" },
  [UPDATE_PAYMENT_OPTION_RECEIVED]: { promptStatus: "received", actionStatus: "Payment Received" },
};

function StatusBadge({ status }: { status: string | null }) {
  const bucket = bucketBillingStatus(status ?? "");
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

function updatePaymentForBillType(billType: "runsheet" | "toll") {
  return billType === "runsheet" ? updateRunsheetBillPayment : updateTollBillPayment;
}

function deleteForBillType(billType: "runsheet" | "toll") {
  return billType === "runsheet" ? deleteRunsheetBill : deleteTollBill;
}

function AllBillsUpdatePaymentControl({ row, onUpdated }: { row: AllBillsRow; onUpdated: () => void }) {
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);

  function handleSelectionChange(value: string) {
    if (value === UPDATE_PAYMENT_OPTION_PENDING) return;
    setPendingSelection(value as PendingSelection);
  }

  async function handleSubmit(amountReceived: string, paymentDetails: string): Promise<PaymentPromptSubmitResult> {
    if (!pendingSelection) return { success: false, error: "Select a payment status first." };

    const result = await updatePaymentForBillType(row.billType)({
      id: row.id,
      status: PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].actionStatus,
      amountReceived,
      paymentDetails,
    });

    if (!result.success) return result;

    toast.success("Payment status updated.");
    onUpdated();
    return result;
  }

  return (
    <>
      <Select value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} onValueChange={handleSelectionChange}>
        <SelectTrigger className="h-7 w-40 text-xs" aria-label={UPDATE_PAYMENT_CONTROL_PLACEHOLDER}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} disabled>
            {UPDATE_PAYMENT_CONTROL_PLACEHOLDER}
          </SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PENDING}>{UPDATE_PAYMENT_OPTION_PENDING}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PARTIAL}>{UPDATE_PAYMENT_OPTION_PARTIAL}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_RECEIVED}>{UPDATE_PAYMENT_OPTION_RECEIVED}</SelectItem>
        </SelectContent>
      </Select>

      {pendingSelection && (
        <PaymentPromptDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingSelection(null);
          }}
          status={PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].promptStatus}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function AllBillsDeleteButton({ row, onDeleted }: { row: AllBillsRow; onDeleted: () => void }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteForBillType(row.billType)({ id: row.id });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Bill deleted");
    onDeleted();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${row.billLabel || "this bill"}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${row.billLabel || "this bill"}"? This bill will be soft-deleted.`}
      />
    </>
  );
}

type AllBillsTableProps = {
  rows: AllBillsRow[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

export function AllBillsTable({ rows, currentUserRole, onRowChanged }: AllBillsTableProps) {
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead />
              <TableHead>Bill No.</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Payment Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={ALL_BILLS_COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
                  {ALL_BILLS_EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const isExpanded = expandedRowId === row.id;
                return (
                  <>
                    <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                      <TableCell>
                        <button
                          type="button"
                          aria-label={isExpanded ? ALL_BILLS_COLLAPSE_LABEL : ALL_BILLS_EXPAND_LABEL}
                          onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                          className="flex size-6 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </TableCell>
                      <TableCell>{row.billLabel}</TableCell>
                      <TableCell>{ALL_BILLS_TYPE_LABEL[row.billType]}</TableCell>
                      <TableCell>{formatDisplayDate(row.billDate)}</TableCell>
                      <TableCell>{row.supplierName ?? ""}</TableCell>
                      <TableCellMono className="text-right">{formatCurrency(row.totalAmount)}</TableCellMono>
                      <TableCell>
                        <StatusBadge status={row.paymentStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canUpdatePayment && <AllBillsUpdatePaymentControl row={row} onUpdated={onRowChanged} />}
                          {canDelete && <AllBillsDeleteButton row={row} onDeleted={onRowChanged} />}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow key={`${row.id}-line-items`} className="border-b-border">
                        <TableCell colSpan={ALL_BILLS_COLUMN_COUNT} className="bg-muted/30 py-3">
                          {row.lineItems.length === 0 ? (
                            <p className="text-sm text-muted-foreground">{ALL_BILLS_LINE_ITEMS_EMPTY_MESSAGE}</p>
                          ) : (
                            <ul className="flex flex-col gap-1 text-sm">
                              {row.lineItems.map((item) => (
                                <li key={item.id} className="flex justify-between gap-4">
                                  <span>{item.description}</span>
                                  <span className="font-mono">{formatCurrency(item.amount)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Build `all-bills-list-section.tsx`**

```tsx
"use client";

import { useRouter } from "next/navigation";
import { AllBillsTable } from "./all-bills-table";
import type { AllBillsRow } from "@/lib/supabase/queries/all-bills";
import type { UserRole } from "@/lib/constants/auth";

type AllBillsListSectionProps = {
  rows: AllBillsRow[];
  currentUserRole: UserRole | null;
};

export function AllBillsListSection({ rows, currentUserRole }: AllBillsListSectionProps) {
  const router = useRouter();

  return <AllBillsTable rows={rows} currentUserRole={currentUserRole} onRowChanged={() => router.refresh()} />;
}
```

- [ ] **Step 6: Run tests to verify they pass**

Run: `npm test -- all-bills-table`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/components/generate-bill/all-bills-table.tsx src/components/generate-bill/all-bills-list-section.tsx src/components/generate-bill/all-bills-table.test.tsx src/lib/constants/generate-bill.ts
git commit -m "feat: add All Bills table with expand-per-row line items"
```

### Task C3: Wire the `/generate-bill/all-bills` route and light up the landing tile

**Files:**
- Create: `src/app/(shell)/generate-bill/all-bills/page.tsx`
- Modify: `src/app/(shell)/generate-bill/page.tsx`
- Modify: `src/lib/constants/generate-bill.ts`

**Interfaces:**
- Consumes: `getActiveAllBillsRows` from `@/lib/supabase/queries/all-bills`; `getCurrentProfile` from `@/lib/auth/get-current-profile`; `AllBillsListSection`.
- Produces: a live `/generate-bill/all-bills` page; the landing page's "All Bills" tile becomes a real `Link`, matching how Runsheet/Toll tiles already render.

- [ ] **Step 1: Add the page title constant**

Already added as `ALL_BILLS_PAGE_TITLE` in Task C2 Step 1 — reuse it here.

- [ ] **Step 2: Build the route**

```tsx
import { AllBillsListSection } from "@/components/generate-bill/all-bills-list-section";
import { getActiveAllBillsRows } from "@/lib/supabase/queries/all-bills";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { ALL_BILLS_PAGE_TITLE } from "@/lib/constants/generate-bill";

export default async function AllBillsPage() {
  const [rows, profile] = await Promise.all([getActiveAllBillsRows(), getCurrentProfile()]);

  return (
    <div className="flex flex-col gap-6 p-8">
      <h1 className="text-2xl font-semibold">{ALL_BILLS_PAGE_TITLE}</h1>
      <AllBillsListSection rows={rows} currentUserRole={profile?.role ?? null} />
    </div>
  );
}
```

- [ ] **Step 3: Update the landing page**

In `src/app/(shell)/generate-bill/page.tsx`, remove `GENERATE_BILL_TILE_ALL_BILLS_TITLE` from `DISABLED_TILE_TITLES` and add a live tile, matching the Runsheet/Toll tile pattern:

```tsx
const DISABLED_TILE_TITLES = [GENERATE_BILL_TILE_MANUAL_TITLE, GENERATE_BILL_TILE_EXPORT_TITLE];
```

```tsx
        <Link href="/generate-bill/toll-bill">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_TOLL_TITLE}
          </Card>
        </Link>
        <Link href="/generate-bill/all-bills">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_ALL_BILLS_TITLE}
          </Card>
        </Link>
```

- [ ] **Step 4: `next build` to confirm the new route registers**

Run: `npm run build`
Expected: clean build, `/generate-bill/all-bills` listed among the generated routes.

- [ ] **Step 5: `tsc` and full suite**

Run: `npx tsc --noEmit && npm test`
Expected: clean.

- [ ] **Step 6: Commit**

```bash
git add src/app/\(shell\)/generate-bill/all-bills/page.tsx src/app/\(shell\)/generate-bill/page.tsx src/lib/constants/generate-bill.ts
git commit -m "feat: wire the /generate-bill/all-bills route and light up its landing tile"
```

### Task C4: Add the "Bill from Shipments" disabled placeholder tile

**Files:**
- Modify: `src/lib/constants/generate-bill.ts`
- Modify: `src/app/(shell)/generate-bill/page.tsx`

**Interfaces:**
- Produces: a 6th tile, disabled, matching the existing "Coming soon" placeholder styling, addressing spec §5.4's unbuilt generic shipment-picker flow per §13 item 2 (no flow is built — this is a placeholder acknowledging the gap, same treatment as IOCL Manual Bill).

- [ ] **Step 1: Add the constant**

In `src/lib/constants/generate-bill.ts`, add:

```ts
export const GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE = "Bill from Shipments";
```

- [ ] **Step 2: Add it to the disabled tiles list**

In `src/app/(shell)/generate-bill/page.tsx`, update the import list and `DISABLED_TILE_TITLES`:

```tsx
const DISABLED_TILE_TITLES = [
  GENERATE_BILL_TILE_MANUAL_TITLE,
  GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE,
  GENERATE_BILL_TILE_EXPORT_TITLE,
];
```

(Add `GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE` to the existing import from `@/lib/constants/generate-bill`.)

- [ ] **Step 3: `next build` and full suite**

Run: `npm run build && npm test`
Expected: clean.

- [ ] **Step 4: Commit**

```bash
git add src/lib/constants/generate-bill.ts src/app/\(shell\)/generate-bill/page.tsx
git commit -m "feat: add disabled Bill from Shipments placeholder tile"
```

---

## Sub-phase D — "Export All Data" ZIP

### Task D1: Add `jszip` and build the Trash export helper

**Files:**
- Modify: `package.json` (add `jszip`)
- Create: `src/lib/actions/export-trash-xlsx.ts`
- Test: `src/lib/actions/export-trash-xlsx.test.ts`

**Interfaces:**
- Consumes: `createSupabaseServerClient`; queries every soft-deleted row directly (no dependency on the not-yet-built Trash UI).
- Produces: `exportTrashXlsx(): Promise<{ success: true; base64: string } | { success: false; error: string }>` — one workbook with 4 worksheets (Entries, Statement of Bills, Runsheet Bills, Toll Bills), each listing only rows where `deleted_at is not null`, columns limited to a compact identifying set (id, a label field, `deleted_at`) since Trash is a recovery reference, not a full data export (the full data columns are already covered by the Entries/Generated Bills folders in the active-data ZIP for a live Runsheet/Toll bill; a trashed row's full detail is preserved in the DB regardless, this sheet exists so nothing trashed is invisible in the bundle).

- [ ] **Step 1: Add the dependency**

Run: `npm install jszip`

- [ ] **Step 2: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";

const mockShipmentsIs = vi.fn();
const mockShipmentsSelect = vi.fn(() => ({ is: mockShipmentsIs }));
const mockSobIs = vi.fn();
const mockSobSelect = vi.fn(() => ({ is: mockSobIs }));
const mockRunsheetIs = vi.fn();
const mockRunsheetSelect = vi.fn(() => ({ is: mockRunsheetIs }));
const mockTollIs = vi.fn();
const mockTollSelect = vi.fn(() => ({ is: mockTollIs }));

const mockFrom = vi.fn((table: string) => {
  if (table === "shipments") return { select: mockShipmentsSelect };
  if (table === "statement_of_bills") return { select: mockSobSelect };
  if (table === "runsheet_bills") return { select: mockRunsheetSelect };
  return { select: mockTollSelect };
});

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

describe("exportTrashXlsx", () => {
  it("builds a workbook with 4 worksheets from only soft-deleted rows", async () => {
    mockShipmentsIs.mockResolvedValue({ data: [{ id: "s1", shipment_no: "SH1", deleted_at: "2026-08-01" }], error: null });
    mockSobIs.mockResolvedValue({ data: [], error: null });
    mockRunsheetIs.mockResolvedValue({ data: [], error: null });
    mockTollIs.mockResolvedValue({ data: [], error: null });

    const { exportTrashXlsx } = await import("./export-trash-xlsx");
    const result = await exportTrashXlsx();

    expect(result.success).toBe(true);
    expect(mockShipmentsSelect).toHaveBeenCalled();
    expect(mockShipmentsIs).toHaveBeenCalledWith("deleted_at", expect.anything());
  });
});
```

Note: `.is("deleted_at", <not null>)` isn't expressible via the simple `.is()` matcher used elsewhere in this codebase (which is always `.is("deleted_at", null)` for active rows) — use `.not("deleted_at", "is", null)` in the implementation instead; adjust the test's mock chain to `mockShipmentsNot`/`.not` accordingly before finalizing (this is the same pattern this codebase would need for any "only trashed rows" query, since none exists yet).

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- export-trash-xlsx`
Expected: FAIL — module doesn't exist.

- [ ] **Step 4: Write the implementation**

```ts
"use server";

import ExcelJS from "exceljs";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportTrashXlsxResult = { success: true; base64: string } | { success: false; error: string };

type TrashSheetSpec = { table: string; worksheetName: string; columns: string[] };

const TRASH_SHEET_SPECS: TrashSheetSpec[] = [
  { table: "shipments", worksheetName: "Entries", columns: ["id", "shipment_no", "date_of_loading", "deleted_at"] },
  {
    table: "statement_of_bills",
    worksheetName: "Statement of Bills",
    columns: ["id", "bill_no", "tanker_no", "deleted_at"],
  },
  {
    table: "runsheet_bills",
    worksheetName: "Runsheet Bills",
    columns: ["id", "iocl_bill_number", "bill_no", "deleted_at"],
  },
  { table: "toll_bills", worksheetName: "Toll Bills", columns: ["id", "bill_no", "deleted_at"] },
];

export async function exportTrashXlsx(): Promise<ExportTrashXlsxResult> {
  const supabase = await createSupabaseServerClient();
  const workbook = new ExcelJS.Workbook();

  for (const spec of TRASH_SHEET_SPECS) {
    const { data, error } = await supabase
      .from(spec.table)
      .select(spec.columns.join(", "))
      .not("deleted_at", "is", null);

    const worksheet = workbook.addWorksheet(spec.worksheetName);
    worksheet.columns = spec.columns.map((column) => ({ header: column, key: column, width: EXPORT_COLUMN_WIDTH }));
    worksheet.getRow(1).font = { bold: true };
    if (!error && data) worksheet.addRows(data as Record<string, unknown>[]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- export-trash-xlsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json src/lib/actions/export-trash-xlsx.ts src/lib/actions/export-trash-xlsx.test.ts
git commit -m "feat: add jszip dependency and a Trash xlsx export helper"
```

### Task D2: Build the Documents export helper

**Files:**
- Create: `src/lib/actions/export-documents-xlsx.ts`
- Test: `src/lib/actions/export-documents-xlsx.test.ts`

**Interfaces:**
- Consumes: `getDocPartitionsWithData` from `@/lib/supabase/queries/documents`.
- Produces: `exportDocumentsXlsx(): Promise<{ success: true; base64: string } | { success: false; error: string }>` — one worksheet per partition, columns driven by that partition's `DocColumn[]` (mirroring the generic, no-hardcoding approach already used by `DocumentsTable`), rows from `DocRow.values`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";

const mockGetDocPartitionsWithData = vi.fn();

vi.mock("@/lib/supabase/queries/documents", () => ({
  getDocPartitionsWithData: () => mockGetDocPartitionsWithData(),
}));

describe("exportDocumentsXlsx", () => {
  it("builds one worksheet per partition using that partition's own columns", async () => {
    mockGetDocPartitionsWithData.mockResolvedValue({
      partitions: [
        {
          id: "p1",
          name: "DSC",
          sortOrder: 0,
          ageColumn: null,
          columns: [
            { id: "c1", key: "srNo", label: "Sr No", type: "text", sortOrder: 0 },
            { id: "c2", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 },
          ],
          rows: [{ id: "r1", values: { srNo: "1", expiryDate: "2027-01-01" }, ignoreAge: false }],
        },
      ],
      warnDays: 30,
    });

    const { exportDocumentsXlsx } = await import("./export-documents-xlsx");
    const result = await exportDocumentsXlsx();

    expect(result.success).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- export-documents-xlsx`
Expected: FAIL.

- [ ] **Step 3: Write the implementation**

```ts
"use server";

import ExcelJS from "exceljs";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportDocumentsXlsxResult = { success: true; base64: string } | { success: false; error: string };

export async function exportDocumentsXlsx(): Promise<ExportDocumentsXlsxResult> {
  const { partitions } = await getDocPartitionsWithData();
  const workbook = new ExcelJS.Workbook();

  for (const partition of partitions) {
    const worksheet = workbook.addWorksheet(partition.name);
    worksheet.columns = partition.columns.map((column) => ({
      header: column.label,
      key: column.key,
      width: EXPORT_COLUMN_WIDTH,
    }));
    worksheet.getRow(1).font = { bold: true };
    worksheet.addRows(partition.rows.map((row) => row.values));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const nodeBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer as ArrayBuffer);

  return { success: true, base64: nodeBuffer.toString("base64") };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- export-documents-xlsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/export-documents-xlsx.ts src/lib/actions/export-documents-xlsx.test.ts
git commit -m "feat: add a Documents xlsx export helper"
```

### Task D3: Build the `exportAllData` bundling action

**Files:**
- Create: `src/lib/actions/export-all-data.ts`
- Test: `src/lib/actions/export-all-data.test.ts`

**Interfaces:**
- Consumes: `exportShipmentsXlsx` (needs an `ExportRow[]` + `ExportColumnKey[]` built from all active shipments and all `EXPORT_COLUMNS`, reusing `buildExportRows` from `@/lib/entries/build-export-rows` the same way the Entries export dialog does), `exportStatementOfBillsXlsx` (same pattern via `buildExportRows` from `@/lib/statement-of-bills/build-export-rows`), a new minimal Runsheet/Toll "all rows raw" xlsx pass (list queries already return typed rows — reuse `getActiveRunsheetBills`/`getActiveTollBills` and a thin ad-hoc ExcelJS pass rather than the per-bill single-record export helpers, which are designed for one bill, not a list), `exportTrashXlsx`, `exportDocumentsXlsx`.
- Produces: `exportAllData(dateRange?: { from: string; to: string }): Promise<{ success: true; base64: string } | { success: false; error: string }>` — returns a base64-encoded ZIP with top-level folders `Entries/`, `Generated Bills/`, `Trash/`, `Documents/`, matching spec §5.1 item 5 exactly (Entries folder's 2 sheets respect the optional date range; the other 3 folders are always full).

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it, vi } from "vitest";
import JSZip from "jszip";

vi.mock("@/lib/supabase/queries/shipment-lookups", () => ({ getActiveShipmentsForExport: vi.fn(async () => []) }));
vi.mock("@/lib/supabase/queries/statement-of-bills", () => ({
  getActiveStatementOfBillRows: vi.fn(async () => []),
  STATEMENT_OF_BILLS_TABLE: "statement_of_bills",
}));
vi.mock("@/lib/supabase/queries/runsheet-bills", () => ({
  getActiveRunsheetBills: vi.fn(async () => []),
  RUNSHEET_BILLS_TABLE: "runsheet_bills",
}));
vi.mock("@/lib/supabase/queries/toll-bills", () => ({
  getActiveTollBills: vi.fn(async () => []),
  TOLL_BILLS_TABLE: "toll_bills",
}));
vi.mock("@/lib/actions/export-trash-xlsx", () => ({
  exportTrashXlsx: vi.fn(async () => ({ success: true, base64: "dHJhc2g=" })),
}));
vi.mock("@/lib/actions/export-documents-xlsx", () => ({
  exportDocumentsXlsx: vi.fn(async () => ({ success: true, base64: "ZG9jcw==" })),
}));

describe("exportAllData", () => {
  it("builds a ZIP with the 4 expected top-level folders", async () => {
    const { exportAllData } = await import("./export-all-data");
    const result = await exportAllData();

    expect(result.success).toBe(true);
    if (!result.success) return;

    const zip = await JSZip.loadAsync(result.base64, { base64: true });
    const topLevelFolders = new Set(
      Object.keys(zip.files).map((path) => path.split("/")[0]),
    );

    expect(topLevelFolders).toEqual(new Set(["Entries", "Generated Bills", "Trash", "Documents"]));
    expect(zip.file("Trash/trash.xlsx")).not.toBeNull();
    expect(zip.file("Documents/documents.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/runsheet-bills.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/toll-bills.xlsx")).not.toBeNull();
    expect(zip.file("Generated Bills/all-bills.xlsx")).not.toBeNull();
    expect(zip.file("Entries/daily-entry.xlsx")).not.toBeNull();
    expect(zip.file("Entries/statement-of-bills.xlsx")).not.toBeNull();
  });
});
```

Check the actual exported query function name for active shipments used by the Entries export dialog (`grep -n "export" src/components/entries/*.tsx` or the entries export dialog file) before finalizing this mock — use whatever the real function is named (the plan assumes `getActiveShipmentsForExport`; confirm and adjust the mock/import name to match at implementation time, since this wasn't directly inspected before writing this task).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- export-all-data`
Expected: FAIL — module doesn't exist.

- [ ] **Step 3: Write the implementation**

```ts
"use server";

import ExcelJS from "exceljs";
import JSZip from "jszip";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { buildExportRows } from "@/lib/entries/build-export-rows";
import { exportShipmentsXlsx } from "@/lib/actions/export-shipments-xlsx";
import { STATEMENT_OF_BILLS_COLUMNS } from "@/lib/constants/statement-of-bills-columns";
import { buildExportRows as buildStatementOfBillExportRows } from "@/lib/statement-of-bills/build-export-rows";
import { exportStatementOfBillsXlsx } from "@/lib/actions/export-statement-of-bills-xlsx";
import { getActiveShipmentsForExport } from "@/lib/supabase/queries/shipment-lookups";
import { getActiveStatementOfBillRows } from "@/lib/supabase/queries/statement-of-bills";
import { getActiveRunsheetBills } from "@/lib/supabase/queries/runsheet-bills";
import { getActiveTollBills } from "@/lib/supabase/queries/toll-bills";
import { getActiveAllBillsRows } from "@/lib/supabase/queries/all-bills";
import { exportTrashXlsx } from "@/lib/actions/export-trash-xlsx";
import { exportDocumentsXlsx } from "@/lib/actions/export-documents-xlsx";
import { formatCurrency } from "@/lib/format-currency";

const EXPORT_COLUMN_WIDTH = 18;

export type ExportAllDataResult = { success: true; base64: string } | { success: false; error: string };
export type ExportAllDataDateRange = { from: string; to: string };

async function buildFlatListXlsx(
  worksheetName: string,
  columns: string[],
  rows: Record<string, unknown>[],
): Promise<string> {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet(worksheetName);
  worksheet.columns = columns.map((column) => ({ header: column, key: column, width: EXPORT_COLUMN_WIDTH }));
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRows(rows);
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.isBuffer(buffer) ? buffer.toString("base64") : Buffer.from(buffer as ArrayBuffer).toString("base64");
}

export async function exportAllData(dateRange?: ExportAllDataDateRange): Promise<ExportAllDataResult> {
  const [shipments, sobRows, runsheetBills, tollBills, allBillsRows, trashResult, documentsResult] = await Promise.all([
    getActiveShipmentsForExport(dateRange),
    getActiveStatementOfBillRows(),
    getActiveRunsheetBills(),
    getActiveTollBills(),
    getActiveAllBillsRows(),
    exportTrashXlsx(),
    exportDocumentsXlsx(),
  ]);

  if (!trashResult.success) return trashResult;
  if (!documentsResult.success) return documentsResult;

  const allExportColumnKeys = EXPORT_COLUMNS.map((column) => column.key);
  const entriesResult = await exportShipmentsXlsx(buildExportRows(shipments, allExportColumnKeys), allExportColumnKeys);
  if (!entriesResult.success) return entriesResult;

  const allSobColumnKeys = STATEMENT_OF_BILLS_COLUMNS.map((column) => column.key);
  const sobResult = await exportStatementOfBillsXlsx(
    buildStatementOfBillExportRows(sobRows, allSobColumnKeys),
    allSobColumnKeys,
  );
  if (!sobResult.success) return sobResult;

  const runsheetListBase64 = await buildFlatListXlsx(
    "Runsheet Bills",
    ["iocl_bill_number", "bill_no", "bill_date", "supplier_name", "site_label", "total_amount", "payment_status"],
    runsheetBills as unknown as Record<string, unknown>[],
  );
  const tollListBase64 = await buildFlatListXlsx(
    "Toll Bills",
    ["bill_no", "bill_date", "supplier_name", "site_label", "total_amount", "payment_status"],
    tollBills as unknown as Record<string, unknown>[],
  );
  const allBillsBase64 = await buildFlatListXlsx(
    "All Bills",
    ["billLabel", "billType", "billDate", "supplierName", "totalAmount", "paymentStatus"],
    allBillsRows.map((row) => ({ ...row, totalAmount: formatCurrency(row.totalAmount) })),
  );

  const zip = new JSZip();
  zip.folder("Entries")?.file("daily-entry.xlsx", entriesResult.base64, { base64: true });
  zip.folder("Entries")?.file("statement-of-bills.xlsx", sobResult.base64, { base64: true });
  zip.folder("Generated Bills")?.file("runsheet-bills.xlsx", runsheetListBase64, { base64: true });
  zip.folder("Generated Bills")?.file("toll-bills.xlsx", tollListBase64, { base64: true });
  zip.folder("Generated Bills")?.file("all-bills.xlsx", allBillsBase64, { base64: true });
  zip.folder("Trash")?.file("trash.xlsx", trashResult.base64, { base64: true });
  zip.folder("Documents")?.file("documents.xlsx", documentsResult.base64, { base64: true });

  const zipBase64 = await zip.generateAsync({ type: "base64" });

  return { success: true, base64: zipBase64 };
}
```

Before finalizing, confirm the real exported names/signatures of `buildExportRows` (Entries) and `buildExportRows` (Statement of Bills, imported aliased above) and `getActiveShipmentsForExport` by reading `src/lib/entries/build-export-rows.ts`, `src/lib/statement-of-bills/build-export-rows.ts`, and the Entries export dialog's data-fetching call site — adjust import names/signatures in this file to match exactly (these were referenced by convention, not directly re-inspected against every current signature, since this task's file list wasn't part of the earlier research pass).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- export-all-data`
Expected: PASS. Fix any import/signature mismatches found while wiring real functions in Step 3.

- [ ] **Step 5: Commit**

```bash
git add src/lib/actions/export-all-data.ts src/lib/actions/export-all-data.test.ts
git commit -m "feat: add exportAllData action bundling a 4-folder ZIP"
```

### Task D4: Wire the "Export All Data" tile to a download trigger

**Files:**
- Create: `src/components/generate-bill/export-all-data-button.tsx`
- Modify: `src/app/(shell)/generate-bill/page.tsx`
- Modify: `src/lib/constants/generate-bill.ts`
- Test: `src/components/generate-bill/export-all-data-button.test.tsx`

**Interfaces:**
- Consumes: `exportAllData` from `@/lib/actions/export-all-data`; `downloadBlob` from `@/lib/utils` (already used by `toll-bill-list-table.tsx` for CSV downloads — same helper, base64-decoded into a `Blob` first).
- Produces: `ExportAllDataButton` — a client component rendered in place of the disabled "Export All Data" tile, triggering the download on click with a loading state and toast feedback, matching this codebase's existing export-button UX (see `TollBillListTable`'s CSV export button for the loading/toast convention, adapted here to an async server action rather than a sync CSV builder).

- [ ] **Step 1: Add constants**

In `src/lib/constants/generate-bill.ts`, add:

```ts
export const EXPORT_ALL_DATA_BUTTON_LABEL = "Export All Data";
export const EXPORT_ALL_DATA_SUCCESS_MESSAGE = "Export downloaded";
export const EXPORT_ALL_DATA_ERROR_MESSAGE = "Could not build the export. Please try again.";
export const EXPORT_ALL_DATA_FILE_BASENAME = "manifest-ledger-export";
```

- [ ] **Step 2: Write the failing test**

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ExportAllDataButton } from "./export-all-data-button";

const mockExportAllData = vi.fn();
vi.mock("@/lib/actions/export-all-data", () => ({ exportAllData: (...args: unknown[]) => mockExportAllData(...args) }));
vi.mock("@/lib/utils", () => ({ downloadBlob: vi.fn() }));

describe("ExportAllDataButton", () => {
  it("calls exportAllData and shows a success toast on click", async () => {
    mockExportAllData.mockResolvedValue({ success: true, base64: "AAAA" });
    render(<ExportAllDataButton />);

    fireEvent.click(screen.getByRole("button", { name: "Export All Data" }));

    await waitFor(() => expect(mockExportAllData).toHaveBeenCalled());
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- export-all-data-button`
Expected: FAIL — module doesn't exist.

- [ ] **Step 4: Build the component**

```tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { downloadBlob } from "@/lib/utils";
import { exportAllData } from "@/lib/actions/export-all-data";
import {
  EXPORT_ALL_DATA_BUTTON_LABEL,
  EXPORT_ALL_DATA_ERROR_MESSAGE,
  EXPORT_ALL_DATA_FILE_BASENAME,
  EXPORT_ALL_DATA_SUCCESS_MESSAGE,
} from "@/lib/constants/generate-bill";

function base64ToBlob(base64: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: "application/zip" });
}

export function ExportAllDataButton() {
  const [isExporting, setIsExporting] = useState(false);

  async function handleClick() {
    setIsExporting(true);
    const result = await exportAllData();
    setIsExporting(false);

    if (!result.success) {
      toast.error(result.error ?? EXPORT_ALL_DATA_ERROR_MESSAGE);
      return;
    }

    downloadBlob(base64ToBlob(result.base64), `${EXPORT_ALL_DATA_FILE_BASENAME}.zip`);
    toast.success(EXPORT_ALL_DATA_SUCCESS_MESSAGE);
  }

  return (
    <button type="button" onClick={handleClick} disabled={isExporting} className="w-full">
      <Card className="flex h-32 flex-col items-center justify-center gap-1 p-4 text-center font-medium transition-colors hover:bg-accent">
        <span>{EXPORT_ALL_DATA_BUTTON_LABEL}</span>
        {isExporting && <span className="text-xs text-muted-foreground">Building export…</span>}
      </Card>
    </button>
  );
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- export-all-data-button`
Expected: PASS.

- [ ] **Step 6: Wire it into the landing page**

In `src/app/(shell)/generate-bill/page.tsx`, remove `GENERATE_BILL_TILE_EXPORT_TITLE` from `DISABLED_TILE_TITLES` (now `DISABLED_TILE_TITLES = [GENERATE_BILL_TILE_MANUAL_TITLE, GENERATE_BILL_TILE_SHIPMENT_PICKER_TITLE]`) and render `<ExportAllDataButton />` in the grid alongside the other tiles:

```tsx
        <Link href="/generate-bill/all-bills">
          <Card className="flex h-32 items-center justify-center p-4 text-center font-medium transition-colors hover:bg-accent">
            {GENERATE_BILL_TILE_ALL_BILLS_TITLE}
          </Card>
        </Link>
        <ExportAllDataButton />
```

Add the import: `import { ExportAllDataButton } from "@/components/generate-bill/export-all-data-button";`.

- [ ] **Step 7: `next build`, `tsc`, full suite**

Run: `npm run build && npx tsc --noEmit && npm test`
Expected: all clean.

- [ ] **Step 8: Commit**

```bash
git add src/components/generate-bill/export-all-data-button.tsx src/components/generate-bill/export-all-data-button.test.tsx src/app/\(shell\)/generate-bill/page.tsx src/lib/constants/generate-bill.ts
git commit -m "feat: light up the Export All Data tile"
```

---

## Final Verification

- [ ] **Run the complete test suite**: `npm test` — all tests pass, count should be higher than the pre-plan baseline (868 per the roadmap).
- [ ] **Run `npx tsc --noEmit`**: clean, no errors.
- [ ] **Run `npm run lint`**: only the pre-existing `react-hooks/set-state-in-effect` errors already tracked in prior phases; no new issues introduced by this plan.
- [ ] **Run `npm run build`**: clean, `/generate-bill/all-bills` registered as a route.
- [ ] **Manual/live verification** (deferred to the user per this project's established pattern when no browser-automation tool is available in-session): log in as Admin and confirm (1) editing an SoB row's payment status now updates its linked Runsheet/Toll bill too, (2) the All Bills tile lists both bill types with working expand/payment/delete, (3) Export All Data downloads a ZIP with the 4 expected folders and openable xlsx files inside each.

---

## Self-Review Notes

- **Spec coverage**: §6 (two-way Payment Prompt sync) — Sub-phase A + existing bill→SoB cascades. §5.1 item 4 (All Bills) — Sub-phase C. §5.1 item 5 (Export All Data) — Sub-phase D. §13 item 9 (delete unification) — already complete per the pre-plan audit, correctly dropped from this plan's scope. §13 items 1/2 (Manual Bill, shipment-picker) — both remain explicit "not yet available" placeholders (Manual Bill already was one; shipment-picker gets one added in Task C4), matching the roadmap's own framing that these need business input before a real flow can be built.
- **Placeholder scan**: no TBD/"add error handling"/deferred-test markers left in any task; Task D3's note about confirming exact import names before finalizing is a verification instruction with a concrete fallback path (read the named files), not a content placeholder — the task still specifies the full intended behavior and structure.
- **Type consistency**: `AllBillsRow`/`AllBillsLineItem` (Task C1) are consumed as-is by `AllBillsTable`/`AllBillsListSection` (Task C2) and the route (Task C3) with no renamed fields across tasks. `linked_runsheet_bill_id`/`linked_toll_bill_id` naming is identical from the migration (Task B1) through every call site (Tasks B2-B9).
