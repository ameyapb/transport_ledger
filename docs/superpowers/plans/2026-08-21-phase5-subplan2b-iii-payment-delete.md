# Phase 5 Sub-plan 2B-iii — Payment Prompt, Update Payment, Delete (Statement of Bills) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Statement of Bills (SoB) table row-level actions: a shared `PaymentPromptDialog` wired to an "Update Payment" dropdown (Payment Pending / Partial Paid / Payment Received) that updates the row's payment fields SoB-locally (no cascade to a linked bill), and an Admin-only soft-delete via a trash icon.

**Architecture:** `PaymentPromptDialog` (`src/components/shared/`) is a dumb, reusable presentational dialog — it takes a `status`, collects Amount Received + Payment Details, and hands the two values to the caller's `onSubmit`. It knows nothing about SoB, bills, or the two-way sync that Sub-plan 5 will add later at other call sites. The SoB-specific wiring — the per-row status dropdown that opens the dialog, and the server action that actually writes to `statement_of_bills` — lives entirely in `src/components/statement-of-bills/` and `src/lib/actions/`. `StatementOfBillsTable` gains a new trailing "Actions" column (mirroring `EntriesTable`'s existing edit/delete actions column) holding both the Update Payment control and the delete trash icon, both gated by a new `currentUserRole` prop threaded down from `StatementOfBillsSection` (which already receives `currentUserRole` from `entries-page-client.tsx`).

**Tech Stack:** Next.js App Router, TypeScript, React, Radix `Select` (`@/components/ui/select`), Vitest + Testing Library.

## Global Constraints

- Delete is Admin-only, role-checked in the server action — no PIN. Source: design doc scope decision 5.
- Update Payment write-role-gates via `hasRole(profile, [USER_ROLE_ADMIN, USER_ROLE_USER])` — matches the table's `update` RLS scope, same as `addStatementOfBillRow`. Source: design doc line 54.
- **No cascade to `linked_bill_id`, even when one is present** — that logic is Sub-plan 5's addition, not 2B's. Source: design doc line 54, and non-goals restated (line 70).
- Choosing "Payment Pending" from the row dropdown is a no-op — it never opens `PaymentPromptDialog`. Source: spec §4.B row-level actions, design doc line 53.
- **Leaving Amount Received or Payment Details blank on submit preserves the row's existing value rather than clearing it** — this is an explicit spec requirement (§4.B: "leaving either blank on submit preserves the row's existing value rather than clearing it"), not the Add Row semantics (which null out blanks). Get this right in the server action.
- Payment Details is force-uppercased on input (spec §6).
- `payment_status` is written uppercased on submit (design doc line 54: "Writes `payment_status` (uppercased)...").
- Every new module/component gets a colocated test in the same task, per CLAUDE.md's testing policy. Full suite + `tsc`/lint must stay clean at the end of the plan.
- No new dependencies.
- Money/amount arithmetic (Amount Received) must not silently corrupt existing data — the update writes only the three payment fields (`payment_status`, `amt_received`, `payment_details`), nothing else on the row.
- Log status-changing actions (payment updates, deletes) with enough context to reconstruct what happened after the fact — structured `console.log`, matching `addStatementOfBillRow`/`deleteShipment`'s exact shape (`action`, id field, `actorId`, `timestamp`).

---

## Task 1: `PaymentPromptDialog` shared component

**Files:**
- Create: `src/components/shared/payment-prompt-dialog.tsx`
- Test: `src/components/shared/payment-prompt-dialog.test.tsx`

**Interfaces:**
- Consumes: `Dialog`, `DialogContent`, `DialogFooter`, `DialogHeader`, `DialogTitle`, `DialogDescription` from `@/components/ui/dialog`; `Button` from `@/components/ui/button`; `Input` from `@/components/ui/input`; `Textarea` from `@/components/ui/textarea`; `Label` from `@/components/ui/label`.
- Produces: `type PaymentPromptStatus = "partial" | "received"`; `type PaymentPromptSubmitResult = { success: true } | { success: false; error: string }`; `PaymentPromptDialog({ open, onOpenChange, status, onSubmit }: PaymentPromptDialogProps)` where `onSubmit: (amountReceived: string, paymentDetails: string) => Promise<PaymentPromptSubmitResult>`. Both fields are passed through as raw strings (possibly empty) — the caller decides how to interpret blank as "preserve existing value." Task 3 (Update Payment control) imports `PaymentPromptDialog`, `PaymentPromptStatus`, and `PaymentPromptSubmitResult`.

This component is domain-agnostic on purpose (design doc scope decision 2) — Sub-plan 5 reuses it for Runsheet/Toll bill lists without modification, adding cascade logic only in its own `onSubmit` wiring.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/shared/payment-prompt-dialog.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PaymentPromptDialog } from "./payment-prompt-dialog";

describe("PaymentPromptDialog", () => {
  it("renders Amount Received and Payment Details fields when open", () => {
    render(
      <PaymentPromptDialog
        open
        onOpenChange={() => {}}
        status="partial"
        onSubmit={async () => ({ success: true })}
      />,
    );

    expect(screen.getByLabelText(/amount received/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/payment details/i)).toBeInTheDocument();
  });

  it("force-uppercases Payment Details as the user types", async () => {
    const user = userEvent.setup();
    render(
      <PaymentPromptDialog
        open
        onOpenChange={() => {}}
        status="received"
        onSubmit={async () => ({ success: true })}
      />,
    );

    await user.type(screen.getByLabelText(/payment details/i), "cheque no 123");

    expect(screen.getByLabelText(/payment details/i)).toHaveValue("CHEQUE NO 123");
  });

  it("calls onSubmit with the entered amount and details, then closes on success", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: true as const }));
    const onOpenChange = vi.fn();
    render(
      <PaymentPromptDialog open onOpenChange={onOpenChange} status="partial" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText(/amount received/i), "2500");
    await user.type(screen.getByLabelText(/payment details/i), "upi");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onSubmit).toHaveBeenCalledWith("2500", "UPI");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("submits with both fields blank when the user leaves them empty", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: true as const }));
    render(
      <PaymentPromptDialog open onOpenChange={() => {}} status="received" onSubmit={onSubmit} />,
    );

    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onSubmit).toHaveBeenCalledWith("", "");
  });

  it("stays open and does not clear fields when onSubmit returns an error", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async () => ({ success: false as const, error: "boom" }));
    const onOpenChange = vi.fn();
    render(
      <PaymentPromptDialog open onOpenChange={onOpenChange} status="partial" onSubmit={onSubmit} />,
    );

    await user.type(screen.getByLabelText(/amount received/i), "500");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(screen.getByLabelText(/amount received/i)).toHaveValue(500);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/shared/payment-prompt-dialog.test.tsx`
Expected: FAIL with "Cannot find module './payment-prompt-dialog'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/components/shared/payment-prompt-dialog.tsx
"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export type PaymentPromptStatus = "partial" | "received";
export type PaymentPromptSubmitResult = { success: true } | { success: false; error: string };

const PAYMENT_PROMPT_TITLE_BY_STATUS: Record<PaymentPromptStatus, string> = {
  partial: "Record partial payment",
  received: "Record payment received",
};

const PAYMENT_PROMPT_DESCRIPTION = "Leave a field blank to keep its current value unchanged.";
const PAYMENT_PROMPT_AMOUNT_LABEL = "Amount Received";
const PAYMENT_PROMPT_DETAILS_LABEL = "Payment Details";
const PAYMENT_PROMPT_CANCEL_LABEL = "Cancel";
const PAYMENT_PROMPT_SUBMIT_LABEL = "Submit";

type PaymentPromptDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: PaymentPromptStatus;
  onSubmit: (amountReceived: string, paymentDetails: string) => Promise<PaymentPromptSubmitResult>;
};

export function PaymentPromptDialog({ open, onOpenChange, status, onSubmit }: PaymentPromptDialogProps) {
  const [amountReceived, setAmountReceived] = useState("");
  const [paymentDetails, setPaymentDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetFields() {
    setAmountReceived("");
    setPaymentDetails("");
    setError(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) resetFields();
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    setError(null);
    const result = await onSubmit(amountReceived, paymentDetails);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    resetFields();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{PAYMENT_PROMPT_TITLE_BY_STATUS[status]}</DialogTitle>
          <DialogDescription>{PAYMENT_PROMPT_DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="payment-prompt-amount-received">{PAYMENT_PROMPT_AMOUNT_LABEL}</Label>
            <Input
              id="payment-prompt-amount-received"
              type="number"
              value={amountReceived}
              onChange={(event) => setAmountReceived(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="payment-prompt-payment-details">{PAYMENT_PROMPT_DETAILS_LABEL}</Label>
            <Textarea
              id="payment-prompt-payment-details"
              value={paymentDetails}
              onChange={(event) => setPaymentDetails(event.target.value.toUpperCase())}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {PAYMENT_PROMPT_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {PAYMENT_PROMPT_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/shared/payment-prompt-dialog.test.tsx`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/shared/payment-prompt-dialog.tsx src/components/shared/payment-prompt-dialog.test.tsx
git commit -m "feat: add shared PaymentPromptDialog component"
```

---

## Task 2: `updateStatementOfBillPayment` server action

**Files:**
- Create: `src/lib/actions/update-statement-of-bill-payment.ts`
- Test: `src/lib/actions/update-statement-of-bill-payment.test.ts`
- Modify: `src/lib/constants/statement-of-bills.ts` (add action log label + error/success constants)

**Interfaces:**
- Consumes: `createSupabaseServerClient` from `@/lib/supabase/server`; `getCurrentProfile` from `@/lib/auth/get-current-profile`; `hasRole` from `@/lib/auth/has-role`; `USER_ROLE_ADMIN`, `USER_ROLE_USER` from `@/lib/constants/auth`; `NOT_AUTHORIZED_ERROR` from `@/lib/constants/shipment`; `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills`.
- Produces: `type UpdateStatementOfBillPaymentStatus = "Partial Paid" | "Payment Received"`; `type UpdateStatementOfBillPaymentResult = { success: true } | { success: false; error: string }`; `async function updateStatementOfBillPayment({ id, status, amountReceived, paymentDetails }: { id: string; status: UpdateStatementOfBillPaymentStatus; amountReceived: string; paymentDetails: string }): Promise<UpdateStatementOfBillPaymentResult>`. Task 3 (Update Payment control) calls this as the `onSubmit` passed to `PaymentPromptDialog`.

Blank-preserves-existing semantics: when `amountReceived` (after `.trim()`) is empty, the update payload omits `amt_received` entirely (Postgres `update()` only touches keys present in the payload, so the existing DB value is left untouched) — same for `paymentDetails` omitting `payment_details`. `payment_status` is always written (uppercased), since choosing a status is what triggers this action in the first place.

- [ ] **Step 1: Add constants**

Add to `src/lib/constants/statement-of-bills.ts`:

```typescript
export const UPDATE_STATEMENT_OF_BILL_PAYMENT_ACTION_LOG_LABEL = "update_statement_of_bill_payment";
export const UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED = "Could not update payment. Please try again.";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/lib/actions/update-statement-of-bill-payment.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));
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
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "upi",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("allows a user role to update payment", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "2500",
      paymentDetails: "cheque",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("statement_of_bills");
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
  });

  it("writes payment_status uppercased along with amount and details", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "neft ref 123",
    });

    expect(mockUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 5000,
      payment_details: "NEFT REF 123",
    });
  });

  it("omits amt_received and payment_details from the update when both are left blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "   ",
      paymentDetails: "",
    });

    expect(mockUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "Could not update payment. Please try again." });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- src/lib/actions/update-statement-of-bill-payment.test.ts`
Expected: FAIL with "Cannot find module './update-statement-of-bill-payment'"

- [ ] **Step 4: Write minimal implementation**

```typescript
// src/lib/actions/update-statement-of-bill-payment.ts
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

const STATEMENT_OF_BILL_PAYMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;

export type UpdateStatementOfBillPaymentStatus = "Partial Paid" | "Payment Received";
export type UpdateStatementOfBillPaymentResult = { success: true } | { success: false; error: string };

type UpdateStatementOfBillPaymentArgs = {
  id: string;
  status: UpdateStatementOfBillPaymentStatus;
  amountReceived: string;
  paymentDetails: string;
};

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

  const trimmedAmount = amountReceived.trim();
  const trimmedDetails = paymentDetails.trim();

  const updatePayload: { payment_status: string; amt_received?: number; payment_details?: string } = {
    payment_status: status.toUpperCase(),
  };
  if (trimmedAmount.length > 0) updatePayload.amt_received = Number(trimmedAmount);
  if (trimmedDetails.length > 0) updatePayload.payment_details = trimmedDetails.toUpperCase();

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update(updatePayload).eq("id", id);

  if (error) {
    return { success: false, error: UPDATE_STATEMENT_OF_BILL_PAYMENT_ERROR_WRITE_FAILED };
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

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/lib/actions/update-statement-of-bill-payment.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/update-statement-of-bill-payment.ts src/lib/actions/update-statement-of-bill-payment.test.ts src/lib/constants/statement-of-bills.ts
git commit -m "feat: add updateStatementOfBillPayment server action"
```

---

## Task 3: `deleteStatementOfBillRow` server action

**Files:**
- Create: `src/lib/actions/delete-statement-of-bill-row.ts`
- Test: `src/lib/actions/delete-statement-of-bill-row.test.ts`
- Modify: `src/lib/constants/statement-of-bills.ts` (add action log label + error constant)

**Interfaces:**
- Consumes: `createSupabaseServerClient` from `@/lib/supabase/server`; `getCurrentProfile` from `@/lib/auth/get-current-profile`; `hasRole` from `@/lib/auth/has-role`; `USER_ROLE_ADMIN` from `@/lib/constants/auth`; `NOT_AUTHORIZED_ERROR` from `@/lib/constants/shipment`; `STATEMENT_OF_BILLS_TABLE` from `@/lib/supabase/queries/statement-of-bills`.
- Produces: `type DeleteStatementOfBillRowResult = { success: true } | { success: false; error: string }`; `async function deleteStatementOfBillRow({ id }: { id: string }): Promise<DeleteStatementOfBillRowResult>`. Task 5 (delete button wiring) calls this directly, same shape as `DeleteDocRowButton` calling `deleteDocRow`.

Copies `deleteShipment`'s exact shape per design doc line 56: `getCurrentProfile()` + `hasRole(profile, [USER_ROLE_ADMIN])` + `deleted_at` update + structured audit log.

- [ ] **Step 1: Add constants**

Add to `src/lib/constants/statement-of-bills.ts`:

```typescript
export const DELETE_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL = "delete_statement_of_bill_row";
export const DELETE_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED = "Could not delete the row. Please try again.";
export const DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE = "Row deleted";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/lib/actions/delete-statement-of-bill-row.test.ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteStatementOfBillRow", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { deleteStatementOfBillRow } = await import("./delete-statement-of-bill-row");

    const result = await deleteStatementOfBillRow({ id: "row-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteStatementOfBillRow } = await import("./delete-statement-of-bill-row");

    const result = await deleteStatementOfBillRow({ id: "row-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { deleteStatementOfBillRow } = await import("./delete-statement-of-bill-row");

    const result = await deleteStatementOfBillRow({ id: "row-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes for an admin user", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { deleteStatementOfBillRow } = await import("./delete-statement-of-bill-row");

    const result = await deleteStatementOfBillRow({ id: "row-1" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("statement_of_bills");
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
  });

  it("returns a write-failed error when the update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteStatementOfBillRow } = await import("./delete-statement-of-bill-row");

    const result = await deleteStatementOfBillRow({ id: "row-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the row. Please try again." });
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- src/lib/actions/delete-statement-of-bill-row.test.ts`
Expected: FAIL with "Cannot find module './delete-statement-of-bill-row'"

- [ ] **Step 4: Write minimal implementation**

```typescript
// src/lib/actions/delete-statement-of-bill-row.ts
"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
import { NOT_AUTHORIZED_ERROR } from "@/lib/constants/shipment";
import {
  DELETE_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
  DELETE_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED,
} from "@/lib/constants/statement-of-bills";
import { STATEMENT_OF_BILLS_TABLE } from "@/lib/supabase/queries/statement-of-bills";

export type DeleteStatementOfBillRowResult = { success: true } | { success: false; error: string };

export async function deleteStatementOfBillRow({ id }: { id: string }): Promise<DeleteStatementOfBillRowResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, [USER_ROLE_ADMIN])) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase.from(STATEMENT_OF_BILLS_TABLE).update({ deleted_at: deletedAt }).eq("id", id);

  if (error) {
    return { success: false, error: DELETE_STATEMENT_OF_BILL_ROW_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      action: DELETE_STATEMENT_OF_BILL_ROW_ACTION_LOG_LABEL,
      rowId: id,
      actorId: profile.id,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/lib/actions/delete-statement-of-bill-row.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 6: Commit**

```bash
git add src/lib/actions/delete-statement-of-bill-row.ts src/lib/actions/delete-statement-of-bill-row.test.ts src/lib/constants/statement-of-bills.ts
git commit -m "feat: add deleteStatementOfBillRow server action"
```

---

## Task 4: Update Payment row control (`StatementOfBillUpdatePaymentControl`)

**Files:**
- Create: `src/components/statement-of-bills/statement-of-bill-update-payment-control.tsx`
- Test: `src/components/statement-of-bills/statement-of-bill-update-payment-control.test.tsx`
- Modify: `src/lib/constants/statement-of-bills.ts` (add dropdown placeholder/option-label constants)

**Interfaces:**
- Consumes: `Select`, `SelectContent`, `SelectItem`, `SelectTrigger`, `SelectValue` from `@/components/ui/select`; `PaymentPromptDialog`, `PaymentPromptStatus`, `PaymentPromptSubmitResult` from `@/components/shared/payment-prompt-dialog` (Task 1); `updateStatementOfBillPayment` from `@/lib/actions/update-statement-of-bill-payment` (Task 2).
- Produces: `StatementOfBillUpdatePaymentControl({ rowId, onUpdated }: { rowId: string; onUpdated: () => void })`. Task 6 (table wiring) renders one per row inside the new Actions column.

Dropdown always resets to the "Update Payment" placeholder after each selection (spec §4.B: "always resets to show 'Payment Pending' as a placeholder — this is an action selector, not a persistent display of current status"). This plan uses a neutral placeholder value (not bound to the `<Select>`'s displayed value across renders) so the trigger never appears to show a persisted status. Selecting "Payment Pending" is a no-op (spec §4.B, design doc line 53) — it does not open the dialog and the control resets immediately.

- [ ] **Step 1: Add constants**

Add to `src/lib/constants/statement-of-bills.ts`:

```typescript
export const UPDATE_PAYMENT_CONTROL_PLACEHOLDER = "Update Payment";
export const UPDATE_PAYMENT_OPTION_PENDING = "Payment Pending";
export const UPDATE_PAYMENT_OPTION_PARTIAL = "Partial Paid";
export const UPDATE_PAYMENT_OPTION_RECEIVED = "Payment Received";
export const UPDATE_STATEMENT_OF_BILL_PAYMENT_SUCCESS_MESSAGE = "Payment updated";
```

- [ ] **Step 2: Write the failing test**

```typescript
// src/components/statement-of-bills/statement-of-bill-update-payment-control.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillUpdatePaymentControl } from "./statement-of-bill-update-payment-control";

const mockUpdateStatementOfBillPayment = vi.fn();
vi.mock("@/lib/actions/update-statement-of-bill-payment", () => ({
  updateStatementOfBillPayment: (...args: unknown[]) => mockUpdateStatementOfBillPayment(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("StatementOfBillUpdatePaymentControl", () => {
  beforeEachSetup();

  function beforeEachSetup() {
    beforeEach(() => {
      mockUpdateStatementOfBillPayment.mockReset();
      mockUpdateStatementOfBillPayment.mockResolvedValue({ success: true });
    });
  }

  it("does not open the payment prompt when 'Payment Pending' is chosen", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillUpdatePaymentControl rowId="row-1" onUpdated={() => {}} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Payment Pending" }));

    expect(screen.queryByText(/record partial payment|record payment received/i)).not.toBeInTheDocument();
    expect(mockUpdateStatementOfBillPayment).not.toHaveBeenCalled();
  });

  it("opens the payment prompt when 'Partial Paid' is chosen", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillUpdatePaymentControl rowId="row-1" onUpdated={() => {}} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Partial Paid" }));

    expect(screen.getByText(/record partial payment/i)).toBeInTheDocument();
  });

  it("calls updateStatementOfBillPayment with the row id and status on submit, then calls onUpdated", async () => {
    const user = userEvent.setup();
    const onUpdated = vi.fn();
    render(<StatementOfBillUpdatePaymentControl rowId="row-42" onUpdated={onUpdated} />);

    await user.click(screen.getByRole("combobox"));
    await user.click(screen.getByRole("option", { name: "Payment Received" }));
    await user.type(screen.getByLabelText(/amount received/i), "1000");
    await user.click(screen.getByRole("button", { name: /submit|save/i }));

    await waitFor(() => {
      expect(mockUpdateStatementOfBillPayment).toHaveBeenCalledWith({
        id: "row-42",
        status: "Payment Received",
        amountReceived: "1000",
        paymentDetails: "",
      });
    });
    expect(onUpdated).toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bill-update-payment-control.test.tsx`
Expected: FAIL with "Cannot find module './statement-of-bill-update-payment-control'"

- [ ] **Step 4: Write minimal implementation**

```typescript
// src/components/statement-of-bills/statement-of-bill-update-payment-control.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  PaymentPromptDialog,
  type PaymentPromptStatus,
  type PaymentPromptSubmitResult,
} from "@/components/shared/payment-prompt-dialog";
import {
  updateStatementOfBillPayment,
  type UpdateStatementOfBillPaymentStatus,
} from "@/lib/actions/update-statement-of-bill-payment";
import {
  UPDATE_PAYMENT_CONTROL_PLACEHOLDER,
  UPDATE_PAYMENT_OPTION_PARTIAL,
  UPDATE_PAYMENT_OPTION_PENDING,
  UPDATE_PAYMENT_OPTION_RECEIVED,
  UPDATE_STATEMENT_OF_BILL_PAYMENT_SUCCESS_MESSAGE,
} from "@/lib/constants/statement-of-bills";

const PAYMENT_PROMPT_STATUS_BY_SELECTION: Record<
  typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED,
  { promptStatus: PaymentPromptStatus; actionStatus: UpdateStatementOfBillPaymentStatus }
> = {
  [UPDATE_PAYMENT_OPTION_PARTIAL]: { promptStatus: "partial", actionStatus: "Partial Paid" },
  [UPDATE_PAYMENT_OPTION_RECEIVED]: { promptStatus: "received", actionStatus: "Payment Received" },
};

type StatementOfBillUpdatePaymentControlProps = {
  rowId: string;
  onUpdated: () => void;
};

export function StatementOfBillUpdatePaymentControl({ rowId, onUpdated }: StatementOfBillUpdatePaymentControlProps) {
  const [pendingSelection, setPendingSelection] = useState<
    typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED | null
  >(null);

  function handleSelectionChange(value: string) {
    if (value === UPDATE_PAYMENT_OPTION_PENDING) return;
    setPendingSelection(value as typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED);
  }

  async function handleSubmit(amountReceived: string, paymentDetails: string): Promise<PaymentPromptSubmitResult> {
    if (!pendingSelection) return { success: false, error: "Select a payment status first." };

    const result = await updateStatementOfBillPayment({
      id: rowId,
      status: PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].actionStatus,
      amountReceived,
      paymentDetails,
    });

    if (!result.success) return result;

    toast.success(UPDATE_STATEMENT_OF_BILL_PAYMENT_SUCCESS_MESSAGE);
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
```

Note: `Select`'s `value` is pinned to the placeholder constant on every render (never updated to the chosen option), which is what makes the dropdown "always reset" per spec — the trigger's displayed value never changes even after a selection commits, since `pendingSelection` only drives whether the dialog is open, not the `<Select>`'s controlled value.

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bill-update-payment-control.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 6: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bill-update-payment-control.tsx src/components/statement-of-bills/statement-of-bill-update-payment-control.test.tsx src/lib/constants/statement-of-bills.ts
git commit -m "feat: add Statement of Bills Update Payment row control"
```

---

## Task 5: Delete row button (`DeleteStatementOfBillRowButton`)

**Files:**
- Create: `src/components/statement-of-bills/delete-statement-of-bill-row-button.tsx`
- Test: `src/components/statement-of-bills/delete-statement-of-bill-row-button.test.tsx`

**Interfaces:**
- Consumes: `ConfirmDeleteDialog` from `@/components/shared/confirm-delete-dialog`; `deleteStatementOfBillRow` from `@/lib/actions/delete-statement-of-bill-row` (Task 3); `Trash2` from `lucide-react`; `toast` from `sonner`; `DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE` from `@/lib/constants/statement-of-bills`.
- Produces: `DeleteStatementOfBillRowButton({ rowId, rowLabel, onDeleted }: { rowId: string; rowLabel: string; onDeleted: () => void })`. Task 6 (table wiring) renders one per row, Admin-only, mirroring `DeleteDocRowButton`.

- [ ] **Step 1: Write the failing test**

```typescript
// src/components/statement-of-bills/delete-statement-of-bill-row-button.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteStatementOfBillRowButton } from "./delete-statement-of-bill-row-button";

const mockDeleteStatementOfBillRow = vi.fn();
vi.mock("@/lib/actions/delete-statement-of-bill-row", () => ({
  deleteStatementOfBillRow: (...args: unknown[]) => mockDeleteStatementOfBillRow(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("DeleteStatementOfBillRowButton", () => {
  beforeEach(() => {
    mockDeleteStatementOfBillRow.mockReset();
  });

  it("opens a confirm dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={() => {}} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/delete this\?/i)).toBeInTheDocument();
    expect(mockDeleteStatementOfBillRow).not.toHaveBeenCalled();
  });

  it("calls deleteStatementOfBillRow and onDeleted after confirming", async () => {
    const user = userEvent.setup();
    mockDeleteStatementOfBillRow.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteStatementOfBillRow).toHaveBeenCalledWith({ id: "row-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows an error toast and does not call onDeleted when the delete fails", async () => {
    const { toast } = await import("sonner");
    const user = userEvent.setup();
    mockDeleteStatementOfBillRow.mockResolvedValue({ success: false, error: "nope" });
    const onDeleted = vi.fn();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("nope");
    });
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/delete-statement-of-bill-row-button.test.tsx`
Expected: FAIL with "Cannot find module './delete-statement-of-bill-row-button'"

- [ ] **Step 3: Write minimal implementation**

```typescript
// src/components/statement-of-bills/delete-statement-of-bill-row-button.tsx
"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteStatementOfBillRow } from "@/lib/actions/delete-statement-of-bill-row";
import { DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE } from "@/lib/constants/statement-of-bills";

type DeleteStatementOfBillRowButtonProps = {
  rowId: string;
  rowLabel: string;
  onDeleted: () => void;
};

export function DeleteStatementOfBillRowButton({ rowId, rowLabel, onDeleted }: DeleteStatementOfBillRowButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteStatementOfBillRow({ id: rowId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE);
    onDeleted();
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

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/delete-statement-of-bill-row-button.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/statement-of-bills/delete-statement-of-bill-row-button.tsx src/components/statement-of-bills/delete-statement-of-bill-row-button.test.tsx
git commit -m "feat: add Statement of Bills delete row button"
```

---

## Task 6: Wire row actions into `StatementOfBillsTable` and the section

**Files:**
- Modify: `src/components/statement-of-bills/statement-of-bills-table.tsx`
- Modify: `src/components/statement-of-bills/statement-of-bills-table.test.tsx`
- Modify: `src/components/statement-of-bills/statement-of-bills-section.tsx`
- Modify: `src/components/statement-of-bills/statement-of-bills-section.test.tsx`

**Interfaces:**
- Consumes: `StatementOfBillUpdatePaymentControl` (Task 4), `DeleteStatementOfBillRowButton` (Task 5), `USER_ROLE_ADMIN`, `USER_ROLE_USER`, `UserRole` from `@/lib/constants/auth`.
- Produces: `StatementOfBillsTable` gains two new props: `currentUserRole: UserRole | null` and `onRowChanged: () => void`. No other component consumes these — this is the final task in the sub-plan.

`StatementOfBillsTable` adds a trailing "Actions" `<TableHead>`/`<TableCell>` per row (unconditionally rendered as a column, matching `EntriesTable`'s pattern where the header cell is always present but its content is gated). Update Payment shows for Admin+User (matches the table's `update` RLS scope, same gate as Add Row); delete shows Admin-only. Both wired to call `onRowChanged` (renamed for this component's context, but the parent section passes its existing `router.refresh()`-triggering callback — `StatementOfBillsSection` already accepts `onRowAdded` from `entries-page-client.tsx`; this task also renames/reuses that plumbing so the same "refresh from the server after a mutation" flow serves add, payment update, and delete alike).

- [ ] **Step 1: Write the failing test for the table**

Add to `src/components/statement-of-bills/statement-of-bills-table.test.tsx` (existing `buildRow` helper reused):

```typescript
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

// ...inside describe("StatementOfBillsTable", () => { ... }), add:

it("shows the Update Payment control for a user role but not the delete button", () => {
  render(
    <StatementOfBillsTable
      rows={[buildRow({ id: "row-1" })]}
      visibleColumnKeys={["bill_no"]}
      currentUserRole={USER_ROLE_USER}
      onRowChanged={() => {}}
    />,
  );

  expect(screen.getByRole("combobox", { name: /update payment/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
});

it("shows both the Update Payment control and the delete button for an admin role", () => {
  render(
    <StatementOfBillsTable
      rows={[buildRow({ id: "row-1" })]}
      visibleColumnKeys={["bill_no"]}
      currentUserRole={USER_ROLE_ADMIN}
      onRowChanged={() => {}}
    />,
  );

  expect(screen.getByRole("combobox", { name: /update payment/i })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
});

it("shows neither row action for an 'other' role or no role", () => {
  render(
    <StatementOfBillsTable
      rows={[buildRow({ id: "row-1" })]}
      visibleColumnKeys={["bill_no"]}
      currentUserRole={USER_ROLE_OTHER}
      onRowChanged={() => {}}
    />,
  );

  expect(screen.queryByRole("combobox", { name: /update payment/i })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-table.test.tsx`
Expected: FAIL — no combobox/button found, and `currentUserRole`/`onRowChanged` are not valid props yet

- [ ] **Step 3: Wire the Actions column into the table**

Modify `src/components/statement-of-bills/statement-of-bills-table.tsx`:

```typescript
"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableCellMono,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnDefinition,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { StatementOfBillUpdatePaymentControl } from "./statement-of-bill-update-payment-control";
import { DeleteStatementOfBillRowButton } from "./delete-statement-of-bill-row-button";
import { cn } from "@/lib/utils";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

const EMPTY_STATE_MESSAGE = "No Statement of Bills rows match the current filters.";

type StatementOfBillsTableProps = {
  rows: StatementOfBillRow[];
  visibleColumnKeys: StatementOfBillColumnKey[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

function isRightAligned(definition: StatementOfBillColumnDefinition): boolean {
  return definition.kind === "number" || definition.kind === "money";
}

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

function renderCellContent(row: StatementOfBillRow, definition: StatementOfBillColumnDefinition) {
  const rawValue = row[definition.field];

  if (definition.kind === "date") return formatDisplayDate(rawValue as string | null);
  if (definition.kind === "money") return formatCurrency((rawValue as number | null) ?? 0);
  if (definition.kind === "enum") return <StatusBadge status={String(rawValue ?? "")} />;
  return rawValue ?? "";
}

export function StatementOfBillsTable({
  rows,
  visibleColumnKeys,
  currentUserRole,
  onRowChanged,
}: StatementOfBillsTableProps) {
  const renderColumns = STATEMENT_OF_BILLS_COLUMNS.filter((column) => visibleColumnKeys.includes(column.key));
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {renderColumns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    isRightAligned(column) && "text-right",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
              {(canUpdatePayment || canDelete) && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Actions
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={renderColumns.length + (canUpdatePayment || canDelete ? 1 : 0)}
                  className="py-8 text-center text-muted-foreground"
                >
                  {EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                  {renderColumns.map((column) => {
                    const alignRight = isRightAligned(column);
                    const CellComponent = alignRight ? TableCellMono : TableCell;
                    return (
                      <CellComponent key={column.key} className={cn(alignRight && "text-right")}>
                        {renderCellContent(row, column)}
                      </CellComponent>
                    );
                  })}
                  {(canUpdatePayment || canDelete) && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canUpdatePayment && (
                          <StatementOfBillUpdatePaymentControl rowId={row.id} onUpdated={onRowChanged} />
                        )}
                        {canDelete && (
                          <DeleteStatementOfBillRowButton
                            rowId={row.id}
                            rowLabel={row.bill_no ?? row.id}
                            onDeleted={onRowChanged}
                          />
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run the table test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-table.test.tsx`
Expected: PASS (all tests, old and new)

- [ ] **Step 5: Write the failing test for the section**

Add to `src/components/statement-of-bills/statement-of-bills-section.test.tsx`:

```typescript
it("passes currentUserRole and a refresh callback down to the table", () => {
  const onRowAdded = vi.fn();
  render(
    <StatementOfBillsSection
      rows={[buildRow({ id: "a" })]}
      currentUserRole={USER_ROLE_ADMIN}
      onRowAdded={onRowAdded}
    />,
  );

  expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
});
```

(Import `USER_ROLE_ADMIN` from `@/lib/constants/auth` at the top of the test file if not already imported.)

- [ ] **Step 6: Run test to verify it fails**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: FAIL — no button with accessible name matching /delete/i, since the section doesn't pass `currentUserRole`/`onRowChanged` to the table yet

- [ ] **Step 7: Wire the section to pass currentUserRole and the refresh callback to the table**

Modify `src/components/statement-of-bills/statement-of-bills-section.tsx` — change only the `<StatementOfBillsTable>` call:

```typescript
      <StatementOfBillsTable
        rows={filteredRows}
        visibleColumnKeys={visibleColumnKeys}
        currentUserRole={currentUserRole}
        onRowChanged={() => onRowAdded?.()}
      />
```

Note: `onRowAdded` (the existing prop from `entries-page-client.tsx`, which calls `router.refresh()`) is reused as-is for payment updates and deletes too — the callback's actual job is "refetch server data after any SoB mutation," not literally "a row was added." Renaming the prop itself is out of scope for this task since `entries-page-client.tsx` already wires it; reusing it keeps this task's diff to the table/section files listed above.

- [ ] **Step 8: Run test to verify it passes**

Run: `npm test -- src/components/statement-of-bills/statement-of-bills-section.test.tsx`
Expected: PASS (all tests, old and new)

- [ ] **Step 9: Run the full suite and type/lint check**

Run: `npm test`
Expected: all tests pass, no regressions.

Run: `npx tsc --noEmit`
Expected: no type errors.

Run: `npm run lint` (or the project's configured lint script)
Expected: clean.

- [ ] **Step 10: Commit**

```bash
git add src/components/statement-of-bills/statement-of-bills-table.tsx src/components/statement-of-bills/statement-of-bills-table.test.tsx src/components/statement-of-bills/statement-of-bills-section.tsx src/components/statement-of-bills/statement-of-bills-section.test.tsx
git commit -m "feat: wire Update Payment and delete row actions into Statement of Bills table"
```

---

## Self-review notes

- **Spec coverage:** Task 1 covers the shared Payment Prompt component (design doc line 53, spec §6 — Amount Received + Payment Details, force-uppercase, Pending-is-no-op semantics enforced by the caller in Task 4). Task 2 covers `updateStatementOfBillPayment` (design doc line 54 — role gate, uppercase status, no cascade, blank-preserves-existing per spec §4.B). Task 3 covers `deleteStatementOfBillRow` (design doc line 56, mirroring `deleteShipment` exactly). Task 4 covers the row-level Update Payment dropdown (spec §4.B — always resets, Pending is a no-op). Task 5 covers the Admin-only delete button via the existing shared `ConfirmDeleteDialog` (design doc line 57). Task 6 wires both into `StatementOfBillsTable` with role gating (design doc line 60).
- **Deliberately out of scope, matching the design doc's non-goals:** no `PaymentPromptDialog` wiring into Runsheet/Toll bill lists (Sub-plan 5); no two-way sync/cascade to `linked_bill_id` of any kind; no PIN-based gating anywhere (this codebase has fully removed PIN prompts per CLAUDE.md); no `pmt_status` (legacy free-text column) automation — untouched by this plan, matching spec §4.B's note that it's user-typed only.
- **Row highlighting** (spec §4.B: rows whose `paymentStatus + pmtStatus` contains "PENDING"/"PART" get a distinct CSS class) is a *display* concern on `StatementOfBillsTable`'s existing row rendering, not a row *action* — it was not in the 2B-iii design doc's file list (design doc lines 50-62 only list Payment Prompt, Update Payment, and Delete) and is not implemented here. Flagging this as a gap for a future sub-plan or a fast-follow, since it's visually adjacent but was not scoped into 2B by the design doc.
- **Type consistency:** `PaymentPromptStatus` ("partial" | "received") from Task 1 is mapped to `UpdateStatementOfBillPaymentStatus` ("Partial Paid" | "Payment Received") from Task 2 via the `PAYMENT_PROMPT_STATUS_BY_SELECTION` lookup in Task 4 — the two type vocabularies are deliberately different (one is the domain-agnostic dialog's internal status, the other is the exact string written to the DB) and Task 4 is the single place that bridges them, consistent with the "dialog knows nothing about SoB" architecture note.
- **No placeholders:** every step has runnable test code and complete implementation code; no "TBD" or "similar to Task N" shortcuts.
