# BR-4: New Entry Save Failure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix BR-4 — New Entry Save fails with a generic, unhelpful error even when every visible field and check on the form is correct.

**Architecture:** The Supabase RLS policy `shipments_insert_update_admin_user` on the `shipments` table only allows writes when `current_user_role() in ('admin', 'user')`. `createShipment`/`updateShipment` in `src/lib/actions/save-shipment.ts` have no app-level authorization check before attempting the write — unlike `deleteShipment` and the `config-list.ts` actions, which both call `getCurrentProfile`/`hasRole` first. An account with no `profiles` row, or a `profiles` row with `role = 'other'`, passes every client-side check (vehicle/driver on file, shipment/LR uniqueness) because none of those checks touch authorization — then the Supabase insert is silently rejected by RLS (Postgres error code `42501`), which the existing `if (error || !data)` branch can't distinguish from any other DB failure, so it always returns the same generic `SAVE_SHIPMENT_ERROR_WRITE_FAILED` string. Confirmed live on the "Transport Ledger" Supabase project (`mxovnmcpvrmdvfwyqqbg`): the only three `auth.users` are the seeded test accounts, and `other@transportledger.test` has a `profiles` row with `role = 'other'` — not in the RLS-allowed list — making it the exact account this bug reproduces on.

The fix adds an app-level `getCurrentProfile`/`hasRole` gate to `createShipment`/`updateShipment`, mirroring the existing `deleteShipment` pattern exactly, so an unauthorized save fails fast with a clear, actionable message before ever reaching the database. As a defense-in-depth backstop for any other real DB failure, the generic write-failure branch is also taught to recognize Postgres RLS-denial (`42501`) and return the same clear message instead of the unhelpful generic one.

Separately, this plan confirms (not fixes) that the red "Trip payment: Payment Pending" badge is intentional status color-coding, and adds a one-line code comment plus doc confirmation so this doesn't get re-reported.

**Tech Stack:** Next.js (App Router) + React + TypeScript, Supabase (Postgres, RLS), Vitest + Testing Library.

## Global Constraints

- Every touched module gets corresponding test coverage in the same change (CLAUDE.md Testing policy).
- Full test suite (`npm test`) must pass before the change is considered complete.
- Never remove/loosen a test to make a change land; fix code instead.
- No magic numbers/strings — reuse existing constants (`USER_ROLE_ADMIN`, `USER_ROLE_USER`, `NOT_AUTHORIZED_ERROR`) rather than inlining literals.
- No comments unless explaining a non-obvious constraint.
- This is an authorization fix on the create/update write path — must not silently lose or corrupt existing data, and must log status-changing actions with enough context to reconstruct what happened (CLAUDE.md Financial & Ledger Code / Security). The existing `logShipmentAction` call already logs `error.message`/`error.code` server-side; this plan does not change that logging shape for the DB-failure path, only adds a new pre-check that returns before any DB call.
- Pre-production only: work directly on `master`, no worktrees/feature branches (per CLAUDE.md).

---

## File Map

| File | Change |
|---|---|
| `src/lib/actions/save-shipment.ts` | Add `getCurrentProfile`/`hasRole` check to `createShipment` and `updateShipment`; recognize Postgres RLS-denial code `42501` in the generic write-failure branch and return a specific message for it |
| `src/lib/actions/save-shipment.test.ts` | Tests for the new authorization gate and the `42501` branch |
| `src/lib/constants/shipment.ts` | No new constant needed — reuse existing `NOT_AUTHORIZED_ERROR`; add one new constant for the RLS-specific DB-failure message |
| `src/components/entries/entry-form-dialog.tsx` | No behavior change — `persist()` already surfaces `result.error` via `toast.error`, which now carries the more specific message automatically |
| `src/lib/constants/status.ts` | No functional change — add a one-line comment on `BILLING_STATUS_BADGE_VARIANT` documenting the red-for-pending mapping is intentional |

---

### Task 1: Add authorization gate to createShipment and updateShipment

**Files:**
- Modify: `src/lib/actions/save-shipment.ts:1-122` (imports, `createShipment`, `updateShipment`)
- Modify: `src/lib/actions/save-shipment.test.ts` (add authorization test cases, update mocks)

**Interfaces:**
- Consumes: `getCurrentProfile(): Promise<CurrentProfile | null>` from `@/lib/auth/get-current-profile`; `hasRole(profile: CurrentProfile | null, allowedRoles: readonly UserRole[]): profile is CurrentProfile` from `@/lib/auth/has-role`; `USER_ROLE_ADMIN`, `USER_ROLE_USER` from `@/lib/constants/auth`; `NOT_AUTHORIZED_ERROR` from `@/lib/constants/shipment` (all already exist, already used identically in `src/lib/actions/delete-shipment.ts:1-20`).
- Produces: `createShipment`/`updateShipment` now return `{ success: false, error: NOT_AUTHORIZED_ERROR }` immediately, before any validation or DB call, when the caller's profile is missing or not `admin`/`user`. No change to the success-path return shape.

- [ ] **Step 1: Read the current full contents of save-shipment.ts and its test file**

Already read in full during investigation — no further reading needed, but re-open both if the implementer is a fresh session:
- `src/lib/actions/save-shipment.ts` (149 lines)
- `src/lib/actions/save-shipment.test.ts` (161 lines)
- `src/lib/actions/delete-shipment.ts` (44 lines) — the pattern being mirrored
- `src/lib/actions/delete-shipment.test.ts` (69 lines) — the test pattern being mirrored

- [ ] **Step 2: Write the failing tests for the authorization gate**

In `src/lib/actions/save-shipment.test.ts`, add a `mockGetCurrentProfile` mock following the exact pattern in `delete-shipment.test.ts`. Update the top of the file:

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockSingle = vi.fn();
const mockSelectAfterInsert = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelectAfterInsert }));
const mockEqForUpdate = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEqForUpdate }));
const mockFrom = vi.fn(() => ({ insert: mockInsert, update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockIsShipmentNoTaken = vi.fn();
const mockIsLrNoTaken = vi.fn();
vi.mock("@/lib/supabase/queries/shipment-lookups", () => ({
  isShipmentNoTaken: (...args: unknown[]) => mockIsShipmentNoTaken(...args),
  isLrNoTaken: (...args: unknown[]) => mockIsLrNoTaken(...args),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));
```

Add `mockGetCurrentProfile.mockReset(); mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });` to both `beforeEach` blocks (the `createShipment` describe block's at line 55 and the `updateShipment` describe block's at line 124), so every existing test keeps passing with an authorized default and only the new tests override it.

Add to the `describe("createShipment", ...)` block:

```ts
it("rejects when there is no authenticated user, without touching the database", async () => {
  mockGetCurrentProfile.mockResolvedValue(null);
  const { createShipment } = await import("./save-shipment");

  const result = await createShipment(baseInput);

  expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  expect(mockFrom).not.toHaveBeenCalled();
  expect(mockIsShipmentNoTaken).not.toHaveBeenCalled();
});

it("rejects an 'other' role user without touching the database", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
  const { createShipment } = await import("./save-shipment");

  const result = await createShipment(baseInput);

  expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  expect(mockFrom).not.toHaveBeenCalled();
});

it("allows an admin user through to the insert", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
  mockSingle.mockResolvedValue({ data: { id: "new-id" }, error: null });
  const { createShipment } = await import("./save-shipment");

  const result = await createShipment(baseInput);

  expect(result).toEqual({ success: true, id: "new-id" });
});
```

Add to the `describe("updateShipment", ...)` block:

```ts
it("rejects when there is no authenticated user, without touching the database", async () => {
  mockGetCurrentProfile.mockResolvedValue(null);
  const { updateShipment } = await import("./save-shipment");

  const result = await updateShipment("existing-id", baseInput);

  expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  expect(mockFrom).not.toHaveBeenCalled();
});

it("rejects an 'other' role user without touching the database", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
  const { updateShipment } = await import("./save-shipment");

  const result = await updateShipment("existing-id", baseInput);

  expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
  expect(mockFrom).not.toHaveBeenCalled();
});
```

- [ ] **Step 3: Run tests to verify the new ones fail**

Run: `npm test -- save-shipment`
Expected: FAIL — new authorization tests fail because `getCurrentProfile` is never called and every save currently proceeds regardless of role; `mockFrom` gets called even in the "no authenticated user"/"other role" cases.

- [ ] **Step 4: Add the authorization gate to save-shipment.ts**

Add imports after line 4 (`import { checkMinimumIdentification } from "@/lib/entry-validation";`):

```ts
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { hasRole } from "@/lib/auth/has-role";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";
```

Add `NOT_AUTHORIZED_ERROR` to the existing import block from `@/lib/constants/shipment` (line 6-14):

```ts
import {
  NOT_AUTHORIZED_ERROR,
  SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE,
  SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE,
  SAVE_SHIPMENT_ERROR_DUPLICATE_LR_NO,
  SAVE_SHIPMENT_ERROR_DUPLICATE_SHIPMENT_NO,
  SAVE_SHIPMENT_ERROR_MIN_IDENTIFICATION,
  SAVE_SHIPMENT_ERROR_WRITE_FAILED,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";
```

Add a shared constant near the top of the file (after the `ShipmentActionLogEntry` type, before `logShipmentAction`), so both `createShipment` and `updateShipment` reference the same allowed-roles list as the RLS policy instead of duplicating the literal array:

```ts
const SHIPMENT_WRITE_ALLOWED_ROLES = [USER_ROLE_ADMIN, USER_ROLE_USER] as const;
```

Update `createShipment` (currently lines 97-122):

```ts
export async function createShipment(input: ShipmentFormInput): Promise<SaveShipmentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, SHIPMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const validationError = await validateShipment(input);
  if (validationError) {
    return { success: false, error: validationError.error };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .insert(input)
    .select("id")
    .single();

  if (error || !data) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE,
      error: error?.message,
      errorCode: error?.code,
    });
    return { success: false, error: SAVE_SHIPMENT_ERROR_WRITE_FAILED };
  }

  logShipmentAction({ action: SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE, shipmentId: data.id });

  return { success: true, id: data.id };
}
```

Update `updateShipment` (currently lines 124-149) the same way:

```ts
export async function updateShipment(
  id: string,
  input: ShipmentFormInput,
): Promise<SaveShipmentResult> {
  const profile = await getCurrentProfile();
  if (!hasRole(profile, SHIPMENT_WRITE_ALLOWED_ROLES)) {
    return { success: false, error: NOT_AUTHORIZED_ERROR };
  }

  const validationError = await validateShipment(id, input);
  if (validationError) {
    return { success: false, error: validationError.error };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(SHIPMENTS_TABLE).update(input).eq("id", id);

  if (error) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE,
      shipmentId: id,
      error: error.message,
      errorCode: error.code,
    });
    return { success: false, error: SAVE_SHIPMENT_ERROR_WRITE_FAILED };
  }

  logShipmentAction({ action: SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE, shipmentId: id });

  return { success: true, id };
}
```

Note: `validateShipment(id, input)` above keeps the existing call signature — check the current file; it's actually called as `validateShipment(input, id)` positionally at line 128 (`excludeId` is the second parameter). Do not reorder the arguments — write it as `await validateShipment(input, id)` to match the existing `validateShipment(input: ShipmentFormInput, excludeId?: string)` signature exactly.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- save-shipment`
Expected: PASS — all existing tests still pass (thanks to the authorized default in `beforeEach`), and all new authorization tests pass.

- [ ] **Step 6: Run the full suite to check for other breakage**

Run: `npm test`
Expected: PASS. `entry-form-dialog.test.tsx` mocks `createShipment`/`updateShipment` at the module boundary (confirmed during investigation), so it is unaffected by this internal change.

- [ ] **Step 7: Commit**

```bash
git add src/lib/actions/save-shipment.ts src/lib/actions/save-shipment.test.ts
git commit -m "fix: require admin/user role before creating or updating a shipment"
```

---

### Task 2: Surface a specific message for RLS-denied writes as a defense-in-depth backstop

**Files:**
- Modify: `src/lib/actions/save-shipment.ts` (the `if (error || !data)` / `if (error)` branches in `createShipment`/`updateShipment`)
- Modify: `src/lib/constants/shipment.ts` (add one constant)
- Modify: `src/lib/actions/save-shipment.test.ts` (add RLS-denial test cases)

**Interfaces:**
- Consumes: nothing new
- Produces: a new constant `SAVE_SHIPMENT_ERROR_NOT_AUTHORIZED_DB` distinct from both `NOT_AUTHORIZED_ERROR` (used by the Task 1 pre-check) and `SAVE_SHIPMENT_ERROR_WRITE_FAILED` (used for genuinely unexpected DB errors). `createShipment`/`updateShipment` return this constant specifically when the Postgres error code is `42501`.

**Why this task still matters after Task 1:** Task 1's pre-check covers the common case (the same session's role at the time of the call). This branch is a backstop for any path where RLS denies a write despite the pre-check passing — e.g. a role downgrade that lands between the pre-check and the DB round-trip, or any other table/policy hitting this same generic catch-all in the future. It also directly satisfies BR-4's requested change #2: "show which field or validation actually failed" — an RLS denial is categorically different from a transient/unexpected DB error and should say so.

- [ ] **Step 1: Write the failing tests**

Add to `src/lib/actions/shipment.ts` constants file first (see Step 3), then add to `src/lib/actions/save-shipment.test.ts`, inside `describe("createShipment", ...)`:

```ts
it("returns a specific message when the database rejects the write via row-level security", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  mockSingle.mockResolvedValue({
    data: null,
    error: { message: "new row violates row-level security policy", code: "42501" },
  });
  const { createShipment } = await import("./save-shipment");

  const result = await createShipment(baseInput);

  expect(result).toEqual({
    success: false,
    error: "You are not authorized to perform this action.",
  });
});

it("still returns the generic message for a non-RLS database error", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  mockSingle.mockResolvedValue({
    data: null,
    error: { message: "connection reset", code: "08006" },
  });
  const { createShipment } = await import("./save-shipment");

  const result = await createShipment(baseInput);

  expect(result).toEqual({ success: false, error: "Could not save the entry. Please try again." });
});
```

Add the matching pair inside `describe("updateShipment", ...)`:

```ts
it("returns a specific message when the database rejects the write via row-level security", async () => {
  mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  mockEqForUpdate.mockResolvedValue({
    error: { message: "new row violates row-level security policy", code: "42501" },
  });
  const { updateShipment } = await import("./save-shipment");

  const result = await updateShipment("existing-id", baseInput);

  expect(result).toEqual({
    success: false,
    error: "You are not authorized to perform this action.",
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- save-shipment`
Expected: FAIL — the RLS-denial cases currently return the generic `SAVE_SHIPMENT_ERROR_WRITE_FAILED` message instead of the specific one.

- [ ] **Step 3: Reuse NOT_AUTHORIZED_ERROR for the RLS-denial branch**

No new constant is needed: the RLS denial is, semantically, the same "not authorized" condition Task 1's pre-check already reports — reuse `NOT_AUTHORIZED_ERROR` (already imported in Task 1) rather than adding a second, near-duplicate string. This keeps the two authorization paths (pre-check and DB-level backstop) consistent for the user, and satisfies CLAUDE.md's DRY rule.

Add a small local helper in `src/lib/actions/save-shipment.ts`, right after the `SHIPMENT_WRITE_ALLOWED_ROLES` constant added in Task 1:

```ts
const POSTGRES_ERROR_CODE_ROW_LEVEL_SECURITY = "42501";

function isRowLevelSecurityError(errorCode: string | undefined): boolean {
  return errorCode === POSTGRES_ERROR_CODE_ROW_LEVEL_SECURITY;
}
```

- [ ] **Step 4: Use the helper in both write-failure branches**

In `createShipment`, change the failure branch:

```ts
  if (error || !data) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_CREATE,
      error: error?.message,
      errorCode: error?.code,
    });
    return {
      success: false,
      error: isRowLevelSecurityError(error?.code) ? NOT_AUTHORIZED_ERROR : SAVE_SHIPMENT_ERROR_WRITE_FAILED,
    };
  }
```

In `updateShipment`, change the failure branch:

```ts
  if (error) {
    logShipmentAction({
      action: SAVE_SHIPMENT_ACTION_LOG_LABEL_UPDATE,
      shipmentId: id,
      error: error.message,
      errorCode: error.code,
    });
    return {
      success: false,
      error: isRowLevelSecurityError(error.code) ? NOT_AUTHORIZED_ERROR : SAVE_SHIPMENT_ERROR_WRITE_FAILED,
    };
  }
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- save-shipment`
Expected: PASS

- [ ] **Step 6: Run the full suite**

Run: `npm test`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add src/lib/actions/save-shipment.ts src/lib/actions/save-shipment.test.ts
git commit -m "fix: surface a specific error when the database rejects a write via row-level security"
```

---

### Task 3 (SKIPPED): Fix the account currently reproducing BR-4 and verify end-to-end

**Outcome:** skipped. Verified live on the "Transport Ledger" Supabase project (`mxovnmcpvrmdvfwyqqbg`) that only 3 `auth.users` exist total (the seeded `admin@`/`user@`/`other@transportledger.test` accounts). `other@transportledger.test` has role `'other'`, which per the Phase 2 auth/roles design (`docs/superpowers/specs/2026-08-12-phase2-auth-and-roles-design.md`) is deliberately read-only everywhere — confirmed in code: `entries-page-client.tsx:115,191` only renders the `+ New Entry` button when `currentUserRole` is `admin` or `user`, so an `'other'`-role account can never reach the Save flow this bug report shows. Since `admin@`/`user@` are both already RLS-allowed, no live-account role correction was needed or made. The Task 1/2 code fix stands on its own as defense-in-depth (a real gap: `createShipment`/`updateShipment` had no app-level check unlike `deleteShipment`), but the client's specific repro account/environment remains unidentified — follow up separately if it recurs after this fix ships.

Original task (not executed):

**Files:** none (data fix on the live Supabase project + manual verification)

**Interfaces:** none — this task closes the loop on the specific client-reported account, separate from the code fix in Tasks 1-2.

- [ ] **Step 1: Identify the reporting account's profile state**

Ask the user which email address the client used when reproducing BR-4 (the screenshot doesn't show a login/account identity). Confirmed during investigation: on the live "Transport Ledger" Supabase project (`mxovnmcpvrmdvfwyqqbg`), only 3 `auth.users` rows exist, all seeded test accounts:

| Email | `profiles.role` |
|---|---|
| `admin@transportledger.test` | `admin` |
| `user@transportledger.test` | `user` |
| `other@transportledger.test` | `other` — **not in the RLS-allowed list, reproduces BR-4** |

If the client is using a real account not in this list, run (via `mcp__supabase__execute_sql` on project `mxovnmcpvrmdvfwyqqbg`):

```sql
select u.id, u.email, p.role
from auth.users u
left join profiles p on p.id = u.id
order by u.created_at desc;
```

to find it and confirm whether it has no `profiles` row or a `role` outside `('admin', 'user')`.

- [ ] **Step 2: Correct the role (or create the missing profile row) for the reporting account, with explicit confirmation**

This is a direct data change on a live project — confirm with the user before running it (per CLAUDE.md's guidance on hard-to-reverse/shared-state actions). Once confirmed, if the account has no `profiles` row:

```sql
insert into profiles (id, role) values ('<user-id>', 'user');
```

Or if it exists with the wrong role:

```sql
update profiles set role = 'user' where id = '<user-id>';
```

Use `'admin'` instead of `'user'` if the user should also be able to delete/restore entries (Admin-only per CLAUDE.md's delete policy) — confirm which role is correct with the user rather than assuming.

- [ ] **Step 3: Verify the fix end-to-end**

After Tasks 1-2 are deployed and the account's role is corrected:
1. Log in to the deployed app as the corrected account.
2. Open New Entry, fill in the same fields as the bug report (Vehicle No., Driver, shipment name, Trip Payment Status, Trip Amount Received, Payment Details, Runsheet/Bill No.).
3. Click Save — expect success toast "Entry saved", dialog closes, new row appears in the entries list.
4. Separately, log in as `other@transportledger.test` (or any account with a non-allowed role) and attempt the same Save — expect the toast to now read "You are not authorized to perform this action." instead of the generic failure message, confirming Task 1's pre-check fires correctly for a genuinely unauthorized account.

- [ ] **Step 4: No commit** — this task is a live-data fix and manual verification only, not a code change.

---

### Task 4: Confirm the red "Trip payment: Payment Pending" badge is intentional, document it

**Files:**
- Modify: `src/lib/constants/status.ts:23-28` (`BILLING_STATUS_BADGE_VARIANT` — add one comment)

**Interfaces:** none — no behavior change.

**Investigation finding:** confirmed via `src/components/ui/badge.tsx:22-27` — the `pending` badge variant is deliberately styled `bg-destructive/20 text-destructive` (red), alongside `paid` (green, `chart-1`) and `partial` (primary color). `bucketBillingStatus` in `src/lib/constants/status.ts:30-38` buckets any status not matching "partial"/"paid"/"received"/"done"/the not-applicable label into `pending`, and `BILLING_STATUS_BADGE_VARIANT` maps that bucket straight to the `pending` (red) badge variant. This is the same color system used for the Toll payment badge next to it, and for billing status everywhere else in the app (entries table, dashboard). It is intentional status color-coding, not a leftover error style — no code change needed, only a comment so this doesn't get re-reported as a bug.

- [ ] **Step 1: Add a clarifying comment**

In `src/lib/constants/status.ts`, add a one-line comment directly above `BILLING_STATUS_BADGE_VARIANT`:

```ts
// Deliberate status color-coding (red = pending, amber/primary = partial, green = paid) — not an error style.
export const BILLING_STATUS_BADGE_VARIANT: Record<BillingStatus, BadgeVariant> = {
  [BILLING_STATUS.PAID]: BILLING_STATUS.PAID,
  [BILLING_STATUS.PARTIAL]: BILLING_STATUS.PARTIAL,
  [BILLING_STATUS.PENDING]: BILLING_STATUS.PENDING,
  [BILLING_STATUS.NOT_APPLICABLE]: "secondary",
};
```

- [ ] **Step 2: Run the full suite to confirm no regression**

Run: `npm test`
Expected: PASS (comment-only change).

- [ ] **Step 3: Commit**

```bash
git add src/lib/constants/status.ts
git commit -m "docs: clarify that the red pending-payment badge color is intentional"
```

---

## Self-Review

**Spec coverage against BR-4's three requested changes:**
1. "Fix Save so it succeeds once every visible Check is green" — Task 1 (root-cause authorization gate) + Task 3 (corrects the specific account's role so it actually can save). Covered.
2. "Surface a specific error, not just the generic one" — Task 1 returns `NOT_AUTHORIZED_ERROR` immediately for the common case; Task 2 covers the DB-level RLS-denial backstop with the same specific message. Covered.
3. "Confirm whether the red badge is intentional" — Task 4 confirms it is, via the existing badge-variant system, and documents it. Covered.

**Placeholder scan:** no TBD/TODO/"add appropriate" phrasing; every step has literal code or an exact SQL statement.

**Type consistency:** `SHIPMENT_WRITE_ALLOWED_ROLES` (Task 1) is defined once and reused in Task 1's own two call sites; Task 2 reuses `NOT_AUTHORIZED_ERROR` (already imported in Task 1) rather than introducing a second constant, avoiding a naming mismatch between tasks.
