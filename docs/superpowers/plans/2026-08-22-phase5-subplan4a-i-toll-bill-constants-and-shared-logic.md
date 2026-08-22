# Phase 5 Sub-phase 4A-i — Toll Bill Constants + Shared Logic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lay the pure-logic foundation for the IOCL Toll Bill feature — field constants, column-building/validation helpers, the auto payment-details rule, and the diff-based Statement of Bills sync algorithm that fixes spec §13 item 7 (the highest-priority bug in the whole spec: Toll Bill edit silently destroying payment data). Also adds the one schema column this sync needs. No UI, no Supabase-calling actions yet — those are sub-phase 4A-ii.

**Architecture:** Mirrors the existing Runsheet Bill pure-logic layer (`src/lib/constants/runsheet-bill.ts`, `src/lib/runsheet-bill-shared.ts`) file-for-file, plus one new module (`diff-toll-bill-line-items.ts`) with no Runsheet equivalent, since Runsheet's single aggregate SoB row never needed an id-based diff. All functions in this sub-phase are pure (no Supabase client, no `"use server"`), so every step is unit-testable in isolation per the project's TDD/testing rules.

**Tech Stack:** TypeScript, Vitest (existing test runner — see `runsheet-bill-shared.test.ts` for the established pattern), Supabase Postgres migration (`supabase/migrations/0001_phase1_shipments_and_config.sql`, edited in place per this project's pre-production single-migration-file policy).

## Global Constraints

- Pre-production: edit the single master migration file in place (`supabase/migrations/0001_phase1_shipments_and_config.sql`) — do not create a new migration file.
- No magic numbers/strings — every literal (HSN/SAC default, error messages, action log labels) lives in a named constant in `src/lib/constants/toll-bill.ts`.
- Money fields go through `Number`/numeric Postgres columns exactly as the existing Runsheet Bill code does (this codebase does not use a Decimal library for bill amounts — matching the established pattern, not introducing a new one).
- Every new module gets a colocated test in the same change; run the full suite before considering the sub-phase complete.
- No comments explaining what code does — only for non-obvious invariants (e.g. why the diff keys on line-item id, not array position).

---

### Task 1: Toll Bill field constants

**Files:**
- Create: `src/lib/constants/toll-bill.ts`
- Test: `src/lib/constants/toll-bill.test.ts`

**Interfaces:**
- Produces: `TOLL_BILL_DEFAULT_REVERSE_CHARGE`, `TOLL_BILL_DEFAULT_GSTIN_NA_LABEL`, `TOLL_BILL_DEFAULT_HSN_SAC`, `TOLL_BILL_FIELD_LABELS` (object), `TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER`, `TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER`, `TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM`, `buildTollBillLineItemPaymentDetails(challanNo: string): string`, `SAVE_TOLL_BILL_ACTION_LOG_LABEL`, `SAVE_TOLL_BILL_ERROR_WRITE_FAILED`, `UPDATE_TOLL_BILL_ACTION_LOG_LABEL`, `UPDATE_TOLL_BILL_ERROR_WRITE_FAILED`, `UPDATE_TOLL_BILL_ERROR_NOT_FOUND` — all consumed by later sub-phases (4A-ii's actions and form, 4B's list/print).

- [ ] **Step 1: Write the failing test for `buildTollBillLineItemPaymentDetails`**

```typescript
// src/lib/constants/toll-bill.test.ts
import { describe, expect, it } from "vitest";
import { buildTollBillLineItemPaymentDetails } from "./toll-bill";

describe("buildTollBillLineItemPaymentDetails", () => {
  it("builds 'Challan {challanNo}' when a challan number is present", () => {
    expect(buildTollBillLineItemPaymentDetails("CH-1002")).toBe("Challan CH-1002");
  });

  it("builds 'Challan ' with a trailing space when the challan number is blank", () => {
    expect(buildTollBillLineItemPaymentDetails("")).toBe("Challan ");
  });

  it("trims the challan number before building the label", () => {
    expect(buildTollBillLineItemPaymentDetails("  CH-9  ")).toBe("Challan CH-9");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/constants/toll-bill.test.ts`
Expected: FAIL with "Cannot find module './toll-bill'" or similar

- [ ] **Step 3: Write the constants module**

```typescript
// src/lib/constants/toll-bill.ts
export const TOLL_BILL_REVERSE_CHARGE_OPTIONS = ["YES", "NO"] as const;
export type TollBillReverseCharge = (typeof TOLL_BILL_REVERSE_CHARGE_OPTIONS)[number];
export const TOLL_BILL_DEFAULT_REVERSE_CHARGE: TollBillReverseCharge = "YES";
export const TOLL_BILL_DEFAULT_GSTIN_NA_LABEL = "Not Applicable";
export const TOLL_BILL_DEFAULT_HSN_SAC = "9965";
export const TOLL_BILL_LINE_ITEM_PRODUCT = "TOLL";

export const TOLL_BILL_FIELD_LABELS = {
  billNo: "Bill No.",
  date: "Date",
  vendorCode: "Vendor Code",
  supplierName: "Supplier Name",
  supplierAddress: "ADDRESS",
  siteAddress: "ADDRESS",
  gstinNa: "GSTIN Number (buyer)",
  gstinNumber: "GSTIN Number",
  reverseCharge: "Reverse Charge Applicable",
  placeOfSupply: "Place of Supply",
  periodFrom: "Bill For the Period - From",
  periodTo: "Bill For the Period - To",
  hsnSac: "HSN / SAC",
} as const;

export const TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER = "Enter Bill No.";
export const TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER = "Supplier Name is required.";
export const TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM =
  "Add at least one line item with a tanker number or challan number and a non-zero toll amount.";

const TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX = "Challan ";

export function buildTollBillLineItemPaymentDetails(challanNo: string): string {
  const trimmed = challanNo.trim();
  return trimmed.length === 0
    ? TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX
    : `${TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX}${trimmed}`;
}

export const SAVE_TOLL_BILL_ACTION_LOG_LABEL = "save_toll_bill";
export const SAVE_TOLL_BILL_ERROR_WRITE_FAILED = "Could not save the bill. Please try again.";
export const UPDATE_TOLL_BILL_ACTION_LOG_LABEL = "update_toll_bill";
export const UPDATE_TOLL_BILL_ERROR_WRITE_FAILED = "Could not update the bill. Please try again.";
export const UPDATE_TOLL_BILL_ERROR_NOT_FOUND = "Toll bill not found or already deleted.";
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/constants/toll-bill.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/constants/toll-bill.ts src/lib/constants/toll-bill.test.ts
git commit -m "feat: add Toll Bill field constants and payment-details helper"
```

---

### Task 2: `toll-bill-shared.ts` — validation + column building

**Files:**
- Create: `src/lib/toll-bill-shared.ts`
- Test: `src/lib/toll-bill-shared.test.ts`

**Interfaces:**
- Consumes: `TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER`, `TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER`, `TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM` (Task 1); `amountInWords` from `src/lib/amount-in-words.ts` (existing, already fixes both §12 bugs — no changes needed here).
- Produces: `TollBillLineItemInput` type `{ id: string; challanNo: string; tankerNo: string; date: string; from: string; destination: string; lrNo: string; quantity: string; tollAmount: string }`, `TollBillInput` type `{ billNo: string; date: string; vendorCode: string; supplierName: string; supplierAddress: string; siteLabel: string; siteAddress: string; placeOfSupply: string; gstinNa: string; gstinNumber: string; reverseCharge: "YES" | "NO"; periodFrom: string; periodTo: string; hsnSac: string; lineItems: TollBillLineItemInput[] }`, `validateTollBillInput(input: TollBillInput): string | null`, `buildTollBillColumns(input: TollBillInput): Record<string, unknown>` — consumed by sub-phase 4A-ii's `save-toll-bill.ts`/`update-toll-bill.ts` actions and `toll-bill-form.tsx`.

**Note on `TollBillInput.lineItems[].id`:** unlike Runsheet Bill's line items (which have no meaningful persisted id — Runsheet's SoB row is one aggregate row, not per-line-item), Toll Bill line items MUST carry a stable `id` from the moment they're created client-side, because Task 3's diff algorithm and 4A-ii's save/update actions key SoB rows off this id via the new `source_line_item_id` column (Task 4).

- [ ] **Step 1: Write the failing tests**

```typescript
// src/lib/toll-bill-shared.test.ts
import { describe, expect, it } from "vitest";
import { buildTollBillColumns, validateTollBillInput, type TollBillInput } from "./toll-bill-shared";

function buildValidInput(overrides: Partial<TollBillInput> = {}): TollBillInput {
  return {
    billNo: "TB-1",
    date: "2026-08-01",
    vendorCode: "11037928",
    supplierName: "SHREE DATTA CARRIERS",
    supplierAddress: "SOME ADDRESS",
    siteLabel: "Koyali Terminal",
    siteAddress: "KOYALI TERMINAL, GUJRAT",
    placeOfSupply: "Maharashtra",
    gstinNa: "Not Applicable",
    gstinNumber: "27AAACI1681G1ZP",
    reverseCharge: "YES",
    periodFrom: "2026-08-01",
    periodTo: "2026-08-31",
    hsnSac: "9965",
    lineItems: [
      {
        id: "line-1",
        challanNo: "CH-1002",
        tankerNo: "MH04AB1234",
        date: "2026-08-05",
        from: "IOCL TROMBAY",
        destination: "PUNE",
        lrNo: "LR-1",
        quantity: "12",
        tollAmount: "500",
      },
    ],
    ...overrides,
  };
}

describe("validateTollBillInput", () => {
  it("returns null for a valid input", () => {
    expect(validateTollBillInput(buildValidInput())).toBeNull();
  });

  it("rejects when Bill No. is blank", () => {
    expect(validateTollBillInput(buildValidInput({ billNo: "  " }))).toBe("Enter Bill No.");
  });

  it("rejects when supplier name is blank", () => {
    expect(validateTollBillInput(buildValidInput({ supplierName: "" }))).toBe("Supplier Name is required.");
  });

  it("rejects when there is no line item with an identifier and non-zero toll amount", () => {
    const result = validateTollBillInput(
      buildValidInput({
        lineItems: [
          {
            id: "line-1",
            challanNo: "",
            tankerNo: "",
            date: "",
            from: "",
            destination: "",
            lrNo: "",
            quantity: "",
            tollAmount: "0",
          },
        ],
      }),
    );
    expect(result).toBe(
      "Add at least one line item with a tanker number or challan number and a non-zero toll amount.",
    );
  });
});

describe("buildTollBillColumns", () => {
  it("maps camelCase input to snake_case columns, computing total and amount-in-words", () => {
    const columns = buildTollBillColumns(
      buildValidInput({
        lineItems: [
          { id: "a", challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: "10", tollAmount: "500" },
          { id: "b", challanNo: "CH-2", tankerNo: "T2", date: "2026-08-02", from: "F2", destination: "D2", lrNo: "L2", quantity: "20", tollAmount: "700" },
        ],
      }),
    );

    expect(columns).toMatchObject({
      bill_no: "TB-1",
      supplier_name: "SHREE DATTA CARRIERS",
      place_of_supply: "Maharashtra",
      total_amount: 1200,
    });
    expect(columns.line_items).toEqual([
      { id: "a", srNo: 1, challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: 10, tollAmount: 500 },
      { id: "b", srNo: 2, challanNo: "CH-2", tankerNo: "T2", date: "2026-08-02", from: "F2", destination: "D2", lrNo: "L2", quantity: 20, tollAmount: 700 },
    ]);
    expect((columns.amount_in_words as string).length).toBeGreaterThan(0);
  });

  it("stores blank optional fields as null", () => {
    const columns = buildTollBillColumns(buildValidInput({ vendorCode: "", hsnSac: "  " }));

    expect(columns.vendor_code).toBeNull();
    expect(columns.hsn_sac).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/toll-bill-shared.test.ts`
Expected: FAIL with "Cannot find module './toll-bill-shared'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/toll-bill-shared.ts
import {
  TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER,
  TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM,
  TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER,
} from "@/lib/constants/toll-bill";
import { amountInWords } from "@/lib/amount-in-words";

export type TollBillLineItemInput = {
  id: string;
  challanNo: string;
  tankerNo: string;
  date: string;
  from: string;
  destination: string;
  lrNo: string;
  quantity: string;
  tollAmount: string;
};

export type TollBillInput = {
  billNo: string;
  date: string;
  vendorCode: string;
  supplierName: string;
  supplierAddress: string;
  siteLabel: string;
  siteAddress: string;
  placeOfSupply: string;
  gstinNa: string;
  gstinNumber: string;
  reverseCharge: "YES" | "NO";
  periodFrom: string;
  periodTo: string;
  hsnSac: string;
  lineItems: TollBillLineItemInput[];
};

export function validateTollBillInput(input: TollBillInput): string | null {
  if (input.billNo.trim().length === 0) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER;
  }
  if (input.supplierName.trim().length === 0) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER;
  }
  const hasValidLineItem = input.lineItems.some(
    (item) =>
      (item.challanNo.trim().length > 0 || item.tankerNo.trim().length > 0) && Number(item.tollAmount) !== 0,
  );
  if (!hasValidLineItem) {
    return TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM;
  }
  return null;
}

export function buildTollBillColumns(input: TollBillInput) {
  const totalAmount = input.lineItems.reduce((sum, item) => sum + Number(item.tollAmount || 0), 0);
  const lineItemsJson = input.lineItems.map((item, index) => ({
    id: item.id,
    srNo: index + 1,
    challanNo: item.challanNo.trim(),
    tankerNo: item.tankerNo.trim(),
    date: item.date || null,
    from: item.from.trim(),
    destination: item.destination.trim(),
    lrNo: item.lrNo.trim(),
    quantity: Number(item.quantity || 0),
    tollAmount: Number(item.tollAmount || 0),
  }));

  return {
    bill_no: input.billNo.trim(),
    bill_date: input.date || null,
    vendor_code: input.vendorCode.trim() || null,
    supplier_name: input.supplierName.trim(),
    supplier_address: input.supplierAddress.trim() || null,
    site_label: input.siteLabel.trim() || null,
    site_address: input.siteAddress.trim() || null,
    place_of_supply: input.placeOfSupply.trim() || null,
    gstin_na: input.gstinNa.trim() || null,
    gstin_number: input.gstinNumber.trim() || null,
    reverse_charge: input.reverseCharge,
    period_from: input.periodFrom || null,
    period_to: input.periodTo || null,
    hsn_sac: input.hsnSac.trim() || null,
    line_items: lineItemsJson,
    total_amount: totalAmount,
    amount_in_words: amountInWords(totalAmount),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/toll-bill-shared.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/toll-bill-shared.ts src/lib/toll-bill-shared.test.ts
git commit -m "feat: add Toll Bill validation and column-building helpers"
```

---

### Task 3: Diff-based Statement of Bills line-item sync algorithm

**Files:**
- Create: `src/lib/toll-bill/diff-toll-bill-line-items.ts`
- Test: `src/lib/toll-bill/diff-toll-bill-line-items.test.ts`

**Interfaces:**
- Consumes: nothing beyond plain arrays of ids/strings — deliberately has zero dependency on Supabase types so it stays a pure, exhaustively-testable function.
- Produces: `diffTollBillLineItems(previousLineItemIds: string[], currentLineItems: { id: string }[]): { insertIds: string[]; updateIds: string[]; removeIds: string[] }` — consumed by sub-phase 4A-ii's `update-toll-bill.ts` action, which will map `insertIds`/`updateIds`/`removeIds` back to full line-item/SoB-row payloads.

This is the fix for spec §13 item 7 (highest-priority bug: Toll Bill edit permanently and silently destroys payment data recorded against previously-billed line items). The algorithm itself only decides *which* ids are new/kept/removed; sub-phase 4A-ii's action layer is responsible for turning `removeIds` into soft-deletes (never hard deletes) and `updateIds` into snapshot-only updates (never touching `payment_status`/`amt_received`).

- [ ] **Step 1: Write the failing tests**

```typescript
// src/lib/toll-bill/diff-toll-bill-line-items.test.ts
import { describe, expect, it } from "vitest";
import { diffTollBillLineItems } from "./diff-toll-bill-line-items";

describe("diffTollBillLineItems", () => {
  it("classifies all current line items as inserts when there were no previous ones", () => {
    const result = diffTollBillLineItems([], [{ id: "a" }, { id: "b" }]);
    expect(result).toEqual({ insertIds: ["a", "b"], updateIds: [], removeIds: [] });
  });

  it("classifies all previous line items as removes when the form now has none", () => {
    const result = diffTollBillLineItems(["a", "b"], []);
    expect(result).toEqual({ insertIds: [], updateIds: [], removeIds: ["a", "b"] });
  });

  it("classifies an id present in both as an update, not an insert or remove", () => {
    const result = diffTollBillLineItems(["a"], [{ id: "a" }]);
    expect(result).toEqual({ insertIds: [], updateIds: ["a"], removeIds: [] });
  });

  it("handles a mix of kept, added, and removed line items in one call", () => {
    const result = diffTollBillLineItems(["a", "b", "c"], [{ id: "a" }, { id: "c" }, { id: "d" }]);
    expect(result.updateIds.sort()).toEqual(["a", "c"]);
    expect(result.insertIds).toEqual(["d"]);
    expect(result.removeIds).toEqual(["b"]);
  });

  it("never classifies the same id into more than one bucket", () => {
    const result = diffTollBillLineItems(["a", "b"], [{ id: "a" }, { id: "b" }]);
    expect(result.insertIds).toEqual([]);
    expect(result.removeIds).toEqual([]);
    expect(result.updateIds.sort()).toEqual(["a", "b"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/lib/toll-bill/diff-toll-bill-line-items.test.ts`
Expected: FAIL with "Cannot find module './diff-toll-bill-line-items'"

- [ ] **Step 3: Write the implementation**

```typescript
// src/lib/toll-bill/diff-toll-bill-line-items.ts
export type TollBillLineItemDiff = {
  insertIds: string[];
  updateIds: string[];
  removeIds: string[];
};

export function diffTollBillLineItems(
  previousLineItemIds: string[],
  currentLineItems: { id: string }[],
): TollBillLineItemDiff {
  const previousIdSet = new Set(previousLineItemIds);
  const currentIdSet = new Set(currentLineItems.map((item) => item.id));

  const insertIds = currentLineItems.filter((item) => !previousIdSet.has(item.id)).map((item) => item.id);
  const updateIds = currentLineItems.filter((item) => previousIdSet.has(item.id)).map((item) => item.id);
  const removeIds = previousLineItemIds.filter((id) => !currentIdSet.has(id));

  return { insertIds, updateIds, removeIds };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/lib/toll-bill/diff-toll-bill-line-items.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/toll-bill/diff-toll-bill-line-items.ts src/lib/toll-bill/diff-toll-bill-line-items.test.ts
git commit -m "feat: add id-based diff algorithm for Toll Bill line-item to SoB row sync"
```

---

### Task 4: Schema — `source_line_item_id` column on `statement_of_bills`

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql`

**Interfaces:**
- Produces: a new nullable `source_line_item_id text` column on `statement_of_bills`, plus a partial index `statement_of_bills_source_line_item_idx` on `(linked_bill_id, source_line_item_id)` where both are non-null. Consumed by sub-phase 4A-ii's `save-toll-bill.ts`/`update-toll-bill.ts` actions (writes) and any future read of "which SoB row came from which Toll Bill line item."

This column is additive-only and does not affect Runsheet Bill's existing single-row-per-bill rows (they simply leave `source_line_item_id` null, same as they already leave `tanker_no`/`from_location`/`product` null).

- [ ] **Step 1: Add the column + index to the master migration file**

Open `supabase/migrations/0001_phase1_shipments_and_config.sql` and locate the `statement_of_bills` table definition (around line 471-511, right after `toll_bills`). Add the new column to the `create table statement_of_bills (...)` block, immediately after `linked_bill_type`:

```sql
  linked_bill_type text check (linked_bill_type in ('runsheet', 'toll')),
  source_line_item_id text,
  deleted_at timestamptz,
```

Then add the new partial index immediately after the existing `statement_of_bills_linked_bill_idx` line (around line 511):

```sql
create index statement_of_bills_linked_bill_idx on statement_of_bills (linked_bill_id) where linked_bill_id is not null;
create index statement_of_bills_source_line_item_idx on statement_of_bills (linked_bill_id, source_line_item_id)
  where linked_bill_id is not null and source_line_item_id is not null;
```

- [ ] **Step 2: Apply the migration to the live Supabase project**

Use the Supabase MCP tool `mcp__supabase__apply_migration` (or the project's established migration-apply workflow) with the full, updated contents of `0001_phase1_shipments_and_config.sql`. Confirm no errors.

- [ ] **Step 3: Verify the column and index exist**

Use `mcp__supabase__list_tables` (or `execute_sql` with `select column_name from information_schema.columns where table_name = 'statement_of_bills'`) to confirm `source_line_item_id` is present, and confirm the new index via `mcp__supabase__get_advisors` (no new security/perf issues expected — this is a plain nullable column + partial index, same shape as the existing `linked_bill_id` index).

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_phase1_shipments_and_config.sql
git commit -m "feat: add source_line_item_id column to statement_of_bills for Toll Bill line-item sync"
```

---

### Task 5: Full suite + typecheck verification

**Files:** none (verification only)

- [ ] **Step 1: Run the full test suite**

Run: `npm test` (or the project's established `npx vitest run` invocation)
Expected: all tests pass, including the new `toll-bill.test.ts`, `toll-bill-shared.test.ts`, and `diff-toll-bill-line-items.test.ts`, with no regressions in existing Runsheet Bill tests.

- [ ] **Step 2: Run typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Confirm no new lint errors**

Run: `npm run lint`
Expected: only the same pre-existing errors noted in prior phases (`use-entry-form.ts`, `use-local-storage-state.ts`-family `react-hooks/set-state-in-effect` violations) — no new issues from this sub-phase's files.

---

## Self-Review Notes (for whoever picks this up)

- Sub-phase 4A-i deliberately ships no Supabase-calling code and no UI — it is pure logic + one schema change, sized to fit comfortably in one session per CLAUDE.md's phase-sizing rule.
- Sub-phase 4A-ii (next) consumes every export from this sub-phase: `TollBillInput`/`TollBillLineItemInput` types, `validateTollBillInput`, `buildTollBillColumns`, `diffTollBillLineItems`, `buildTollBillLineItemPaymentDetails`, and all of `src/lib/constants/toll-bill.ts`. Its actions (`save-toll-bill.ts`, `update-toll-bill.ts`) will be the first code to actually read/write `source_line_item_id`.
- The diff algorithm's `updateIds` bucket does not itself protect payment data — that protection comes from 4A-ii's action only ever writing snapshot fields (never `payment_status`/`amt_received`/`payment_details`-as-payment-record) on `updateIds` rows, mirroring `update-runsheet-bill.ts`'s existing snapshot-only update. Flag this explicitly when reviewing 4A-ii, since it's the actual fix for spec §13 item 7, not just the diff itself.
