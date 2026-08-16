# Phase 4 Sub-plan 4 — App-wide alert banner + nav badge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface document expiry/age warnings app-wide via a dismissible banner (rendered on every page) and a count badge on the Documents nav item, both driven by one shared aggregation of existing per-cell status logic.

**Architecture:** A new pure aggregation function walks `getDocPartitionsWithData()` output and reuses the existing `bucketExpiryStatus`/`bucketVehicleAgeStatus` bucketing (already used per-cell in `document-cell.tsx`) to produce `{ expiredCount, warningCount }`. `(shell)/layout.tsx` fetches this alongside the current profile fetch and passes counts down to a new `DocumentAlertBanner` client component and to `Sidebar` as a badge count prop. Dismissal is `sessionStorage`-backed, keyed on the exact `{expiredCount, warningCount}` pair so a new expiry after dismissal un-hides the banner.

**Tech Stack:** Next.js App Router (server layout + client components), React, TypeScript, Vitest + Testing Library, existing `bucketExpiryStatus`/`bucketVehicleAgeStatus` helpers, shadcn/ui `Badge`.

## Global Constraints

- No new schema or migration — reads existing `doc_partitions`/`doc_columns`/`doc_rows`/`app_settings` data only.
- No change to `document-cell.tsx`'s own per-cell badges — this only aggregates what's already computed there.
- No persistence of dismissal beyond the browser tab session (`sessionStorage` only — no DB column, no cookie).
- No duplicated bucketing logic — the new aggregation helper reuses `bucketExpiryStatus`/`bucketVehicleAgeStatus` as-is, mirroring `document-cell.tsx` lines 42-47 exactly.
- Every literal that carries meaning (copy template, sessionStorage key) lives in `src/lib/constants/documents-ui.ts` as a named constant — no magic strings.
- Every new module gets tests in the same change; run the full suite before considering the work complete.
- Worst-case degradation (query failure inside `getDocPartitionsWithData()`) yields `expiredCount = warningCount = 0`, which just hides the banner/badge — no new error handling needed, this is existing, unchanged behavior.

---

## File Structure

- `src/lib/documents/document-alert-counts.ts` (new) — pure aggregation function `computeDocumentAlertCounts`.
- `src/lib/documents/document-alert-counts.test.ts` (new) — unit tests for the aggregation function.
- `src/lib/constants/documents-ui.ts` (edit) — add banner copy template and sessionStorage key constants.
- `src/components/shell/document-alert-banner.tsx` (new) — client component rendering the dismissible banner.
- `src/components/shell/document-alert-banner.test.tsx` (new) — component tests.
- `src/components/shell/sidebar.tsx` (edit) — add `documentAlertCount` prop and badge rendering on the Documents nav item.
- `src/components/shell/sidebar.test.tsx` (edit) — extend with badge presence/absence/count tests.
- `src/app/(shell)/layout.tsx` (edit) — fetch `getDocPartitionsWithData()` alongside profile, compute counts, wire into `Sidebar` and `DocumentAlertBanner`.

## Task Right-Sizing

Two tasks. Task 1 delivers the aggregation helper (a fully testable, independent unit). Task 2 delivers the UI (banner + badge + wiring), which depends on Task 1's function signature but is otherwise a self-contained, independently reviewable deliverable — one reviewer gate for logic, one for UI/integration.

---

### Task 1: `computeDocumentAlertCounts` aggregation helper

**Files:**
- Create: `src/lib/documents/document-alert-counts.ts`
- Test: `src/lib/documents/document-alert-counts.test.ts`

**Interfaces:**
- Consumes: `DocPartition`, `DocColumn`, `DocRow` types from `src/lib/supabase/queries/documents.ts` (already defined — `DocPartition` has `id`, `name`, `sortOrder`, `ageColumn: string | null`, `columns: DocColumn[]`, `rows: DocRow[]`; `DocColumn` has `key`, `label`, `type: "text" | "number" | "date"`, `sortOrder`; `DocRow` has `id`, `values: Record<string, string>`, `ignoreAge: boolean`). Consumes `bucketExpiryStatus(dateValue: string, warnDays: number): DocumentDateStatus` from `src/lib/documents/expiry-status.ts` and `bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): DocumentDateStatus` from `src/lib/documents/vehicle-age-status.ts`.
- Produces: `computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): { expiredCount: number; warningCount: number }`, exported from `src/lib/documents/document-alert-counts.ts`. Task 2 imports this exact name and return shape.

- [ ] **Step 1: Write the failing tests**

Create `src/lib/documents/document-alert-counts.test.ts`:

```typescript
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { computeDocumentAlertCounts } from "./document-alert-counts";
import type { DocPartition } from "@/lib/supabase/queries/documents";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

function makePartition(overrides: Partial<DocPartition>): DocPartition {
  return {
    id: "partition-1",
    name: "Vehicles",
    sortOrder: 0,
    ageColumn: null,
    columns: [],
    rows: [],
    ...overrides,
  };
}

describe("computeDocumentAlertCounts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns zero counts for no partitions", () => {
    expect(computeDocumentAlertCounts([], 30)).toEqual({ expiredCount: 0, warningCount: 0 });
  });

  it("returns zero counts when no date columns are expired or warning", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [{ id: "r1", values: { insurance_expiry: "2027-01-01" }, ignoreAge: false }],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0 });
  });

  it("counts expired and warning across multiple partitions and non-age date columns", () => {
    const partitions = [
      makePartition({
        id: "p1",
        columns: [
          { id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 },
          { id: "c2", key: "puc_expiry", label: "PUC Expiry", type: "date", sortOrder: 1 },
        ],
        rows: [
          { id: "r1", values: { insurance_expiry: "2026-08-01", puc_expiry: "2026-08-20" }, ignoreAge: false },
        ],
      }),
      makePartition({
        id: "p2",
        columns: [{ id: "c3", key: "fitness_expiry", label: "Fitness Expiry", type: "date", sortOrder: 0 }],
        rows: [{ id: "r2", values: { fitness_expiry: "2026-08-14" }, ignoreAge: false }],
      }),
    ];

    // insurance_expiry 2026-08-01 -> expired; puc_expiry 2026-08-20 -> warning (5 days out, warnDays 30)
    // fitness_expiry 2026-08-14 -> expired
    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 2, warningCount: 1 });
  });

  it("uses bucketVehicleAgeStatus for the ageColumn and skips it when ignoreAge is true", () => {
    const partitions = [
      makePartition({
        ageColumn: "registration_date",
        columns: [{ id: "c1", key: "registration_date", label: "Registration Date", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { registration_date: "2015-01-01" }, ignoreAge: false }, // > 8 years -> expired
          { id: "r2", values: { registration_date: "2015-01-01" }, ignoreAge: true }, // ignored -> none
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 1, warningCount: 0 });
  });

  it("ignores non-date columns entirely", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "notes", label: "Notes", type: "text", sortOrder: 0 }],
        rows: [{ id: "r1", values: { notes: "2020-01-01" }, ignoreAge: false }],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0 });
  });

  it("contributes nothing for an empty or invalid date value", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { insurance_expiry: "" }, ignoreAge: false },
          { id: "r2", values: { insurance_expiry: "not-a-date" }, ignoreAge: false },
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0 });
  });

  it("disables the warning bucket when warnDays is 0, still counting expired", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { insurance_expiry: "2026-08-15" }, ignoreAge: false }, // today -> would be warning
          { id: "r2", values: { insurance_expiry: "2026-08-01" }, ignoreAge: false }, // expired
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 0)).toEqual({ expiredCount: 1, warningCount: 0 });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/lib/documents/document-alert-counts.test.ts`
Expected: FAIL — `document-alert-counts.ts` does not exist / `computeDocumentAlertCounts` is not defined.

- [ ] **Step 3: Write the implementation**

Create `src/lib/documents/document-alert-counts.ts`:

```typescript
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition } from "@/lib/supabase/queries/documents";

export type DocumentAlertCounts = {
  expiredCount: number;
  warningCount: number;
};

export function computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): DocumentAlertCounts {
  let expiredCount = 0;
  let warningCount = 0;

  for (const partition of partitions) {
    const dateColumns = partition.columns.filter((column) => column.type === "date");

    for (const row of partition.rows) {
      for (const column of dateColumns) {
        const value = row.values[column.key] ?? "";
        const status =
          column.key === partition.ageColumn
            ? bucketVehicleAgeStatus(value, row.ignoreAge)
            : bucketExpiryStatus(value, warnDays);

        if (status === "expired") expiredCount += 1;
        else if (status === "warning") warningCount += 1;
      }
    }
  }

  return { expiredCount, warningCount };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/lib/documents/document-alert-counts.test.ts`
Expected: PASS (all 7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/documents/document-alert-counts.ts src/lib/documents/document-alert-counts.test.ts
git commit -m "feat: add computeDocumentAlertCounts aggregation helper"
```

---

### Task 2: Alert banner, nav badge, and layout wiring

**Files:**
- Modify: `src/lib/constants/documents-ui.ts`
- Create: `src/components/shell/document-alert-banner.tsx`
- Test: `src/components/shell/document-alert-banner.test.tsx`
- Modify: `src/components/shell/sidebar.tsx`
- Modify: `src/components/shell/sidebar.test.tsx`
- Modify: `src/app/(shell)/layout.tsx`

**Interfaces:**
- Consumes: `computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): { expiredCount: number; warningCount: number }` from Task 1 (`src/lib/documents/document-alert-counts.ts`). `getDocPartitionsWithData(): Promise<{ partitions: DocPartition[]; warnDays: number }>` from `src/lib/supabase/queries/documents.ts`. `getCurrentProfile()` from `src/lib/auth/get-current-profile.ts` (existing, already used in the layout). `Badge` from `src/components/ui/badge.tsx` (variants include `"expired"` and `"warning"`, both existing). `NAV_ITEMS` from `src/lib/constants/nav.ts`.
- Produces: `DocumentAlertBanner({ expiredCount, warningCount, warnDays }: { expiredCount: number; warningCount: number; warnDays: number })` exported from `src/components/shell/document-alert-banner.tsx`. `Sidebar` gains an optional prop `documentAlertCount?: number` (existing `currentUserRole` prop unchanged). New constants `DOCUMENT_ALERT_BANNER_COPY` (a function) and `DOCUMENT_ALERT_DISMISSED_STORAGE_KEY` exported from `src/lib/constants/documents-ui.ts`.

- [ ] **Step 1: Add banner copy and storage key constants**

Edit `src/lib/constants/documents-ui.ts` — add after the existing `DOCUMENT_STATUS_LABEL` export:

```typescript
export const DOCUMENT_ALERT_DISMISSED_STORAGE_KEY = "manifest-ledger:document-alert-dismissed";

export function formatDocumentAlertBannerCopy(expiredCount: number, warningCount: number, warnDays: number): string {
  return `⚠ ${expiredCount} expired · ${warningCount} renewing within ${warnDays} days — vehicle documents/insurance need attention`;
}
```

- [ ] **Step 2: Write the failing banner component tests**

Create `src/components/shell/document-alert-banner.test.tsx`:

```typescript
import { describe, expect, it, beforeEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DocumentAlertBanner } from "./document-alert-banner";
import { DOCUMENT_ALERT_DISMISSED_STORAGE_KEY } from "@/lib/constants/documents-ui";

describe("DocumentAlertBanner", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    cleanup();
  });

  it("renders nothing when both counts are zero", () => {
    const { container } = render(<DocumentAlertBanner expiredCount={0} warningCount={0} warnDays={30} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders the copy template and a View Documents link when counts are non-zero", () => {
    render(<DocumentAlertBanner expiredCount={2} warningCount={3} warnDays={30} />);

    expect(screen.getByText(/2 expired/i)).toBeInTheDocument();
    expect(screen.getByText(/3 renewing within 30 days/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view documents/i })).toHaveAttribute("href", "/documents");
  });

  it("hides the banner after Dismiss is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));

    expect(screen.queryByText(/2 expired/i)).not.toBeInTheDocument();
  });

  it("stays hidden across a remount with the same dismissed counts", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    unmount();

    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    expect(screen.queryByText(/2 expired/i)).not.toBeInTheDocument();
  });

  it("reappears after remount when the counts changed since dismissal", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));
    unmount();

    render(<DocumentAlertBanner expiredCount={3} warningCount={0} warnDays={30} />);

    expect(screen.getByText(/3 expired/i)).toBeInTheDocument();
  });

  it("writes the dismissed pair to sessionStorage under the documented key", async () => {
    const user = userEvent.setup();
    render(<DocumentAlertBanner expiredCount={1} warningCount={4} warnDays={15} />);

    await user.click(screen.getByRole("button", { name: /dismiss/i }));

    expect(window.sessionStorage.getItem(DOCUMENT_ALERT_DISMISSED_STORAGE_KEY)).toBe(
      JSON.stringify({ expiredCount: 1, warningCount: 4 }),
    );
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/components/shell/document-alert-banner.test.tsx`
Expected: FAIL — `document-alert-banner.tsx` does not exist.

- [ ] **Step 4: Write the banner component**

Create `src/components/shell/document-alert-banner.tsx`:

```typescript
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_ALERT_DISMISSED_STORAGE_KEY,
  formatDocumentAlertBannerCopy,
} from "@/lib/constants/documents-ui";

type DocumentAlertBannerProps = {
  expiredCount: number;
  warningCount: number;
  warnDays: number;
};

type DismissedCounts = { expiredCount: number; warningCount: number };

function readDismissedCounts(): DismissedCounts | null {
  const raw = window.sessionStorage.getItem(DOCUMENT_ALERT_DISMISSED_STORAGE_KEY);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as DismissedCounts;
  } catch {
    return null;
  }
}

export function DocumentAlertBanner({ expiredCount, warningCount, warnDays }: DocumentAlertBannerProps) {
  // sessionStorage is unavailable during server render, so dismissal state
  // is resolved client-side only, after mount (same pattern as document-cell.tsx).
  const [hasMounted, setHasMounted] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    setHasMounted(true);
    const dismissed = readDismissedCounts();
    setIsDismissed(
      dismissed !== null && dismissed.expiredCount === expiredCount && dismissed.warningCount === warningCount,
    );
  }, [expiredCount, warningCount]);

  const hasAlerts = expiredCount > 0 || warningCount > 0;
  if (!hasMounted || !hasAlerts || isDismissed) {
    return null;
  }

  function handleDismiss() {
    window.sessionStorage.setItem(
      DOCUMENT_ALERT_DISMISSED_STORAGE_KEY,
      JSON.stringify({ expiredCount, warningCount }),
    );
    setIsDismissed(true);
  }

  return (
    <div className="flex items-center justify-between gap-4 border-b border-border bg-destructive/10 px-6.5 py-2.5 text-[13px] text-destructive">
      <span>{formatDocumentAlertBannerCopy(expiredCount, warningCount, warnDays)}</span>
      <div className="flex shrink-0 items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/documents">View Documents</Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={handleDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
```

Check `src/components/ui/button.tsx` exists with `asChild`, `variant`, `size` props before this step (it is a standard shadcn/ui component already used elsewhere in this codebase per the `Badge`/shadcn pattern) — if the exact variant names `"outline"` / `"ghost"` / `"sm"` differ, match whatever this repo's `button.tsx` actually exports instead of introducing new ones.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/components/shell/document-alert-banner.test.tsx`
Expected: PASS (all 6 tests)

- [ ] **Step 6: Write the failing Sidebar badge tests**

Edit `src/components/shell/sidebar.test.tsx` — add new test cases inside the existing `describe("Sidebar", ...)` block, after the last existing `it`:

```typescript
  it("shows a count badge on the Documents nav item when documentAlertCount is positive", () => {
    render(<Sidebar currentUserRole="admin" documentAlertCount={7} />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).toHaveTextContent("7");
  });

  it("hides the Documents nav badge when documentAlertCount is zero", () => {
    render(<Sidebar currentUserRole="admin" documentAlertCount={0} />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).not.toHaveTextContent(/\d/);
  });

  it("hides the Documents nav badge when documentAlertCount is omitted", () => {
    render(<Sidebar currentUserRole="admin" />);

    const documentsLink = screen.getByRole("link", { name: /documents/i });
    expect(documentsLink).not.toHaveTextContent(/\d/);
  });
```

- [ ] **Step 7: Run tests to verify they fail**

Run: `npx vitest run src/components/shell/sidebar.test.tsx`
Expected: FAIL — the three new tests fail because `Sidebar` does not accept/render `documentAlertCount`.

- [ ] **Step 8: Add the badge prop and rendering to Sidebar**

Edit `src/components/shell/sidebar.tsx`. First, add the `Badge` import alongside the existing imports:

```typescript
import { Badge } from "@/components/ui/badge";
```

Update the props type (replace lines 27-29):

```typescript
type SidebarProps = {
  currentUserRole: CurrentProfile["role"] | null;
  documentAlertCount?: number;
};

const DOCUMENTS_NAV_HREF = "/documents";
```

Update the function signature (replace line 31):

```typescript
export function Sidebar({ currentUserRole, documentAlertCount }: SidebarProps) {
```

Update the nav item rendering inside `NAV_ITEMS.map` (replace lines 44-62) to insert the badge after the label:

```typescript
        {NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.href];
          const isActive = pathname === item.href;
          const showDocumentBadge =
            item.href === DOCUMENTS_NAV_HREF && documentAlertCount !== undefined && documentAlertCount > 0;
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
            </Link>
          );
        })}
```

- [ ] **Step 9: Run tests to verify they pass**

Run: `npx vitest run src/components/shell/sidebar.test.tsx`
Expected: PASS (all tests, existing + 3 new)

- [ ] **Step 10: Wire counts into the shell layout**

Edit `src/app/(shell)/layout.tsx`:

```typescript
import { Sidebar } from "@/components/shell/sidebar";
import { BrandStrip } from "@/components/shell/brand-strip";
import { DocumentAlertBanner } from "@/components/shell/document-alert-banner";
import { Toaster } from "@/components/ui/sonner";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { getDocPartitionsWithData } from "@/lib/supabase/queries/documents";
import { computeDocumentAlertCounts } from "@/lib/documents/document-alert-counts";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const [profile, { partitions, warnDays }] = await Promise.all([
    getCurrentProfile(),
    getDocPartitionsWithData(),
  ]);
  const { expiredCount, warningCount } = computeDocumentAlertCounts(partitions, warnDays);

  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar currentUserRole={profile?.role ?? null} documentAlertCount={expiredCount + warningCount} />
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

- [ ] **Step 11: Run the full test suite**

Run: `npx vitest run`
Expected: PASS — all tests in the repo pass, including the new and modified ones.

- [ ] **Step 12: Type-check and lint**

Run: `npx tsc --noEmit`
Expected: no type errors.

Run: `npm run lint` (or the repo's configured lint script — check `package.json` if the name differs)
Expected: no lint errors.

- [ ] **Step 13: Manual smoke check**

Run: `npm run dev`, sign in, and visit a non-Documents page (e.g. `/dashboard`). Confirm:
- If any tracked document date is expired/warning, the banner appears below the brand strip with correct counts and a working "View Documents" link.
- The Documents nav item shows a matching count badge.
- Clicking Dismiss hides the banner; navigating to another page keeps it hidden; closing and reopening the tab (or clearing sessionStorage) brings it back.

- [ ] **Step 14: Commit**

```bash
git add src/lib/constants/documents-ui.ts src/components/shell/document-alert-banner.tsx src/components/shell/document-alert-banner.test.tsx src/components/shell/sidebar.tsx src/components/shell/sidebar.test.tsx "src/app/(shell)/layout.tsx"
git commit -m "feat: add app-wide document alert banner and nav badge"
```

---

## Self-Review Notes

- **Spec coverage:** aggregation helper (Task 1), banner component with copy/dismiss/reappear semantics (Task 2 steps 1-5), nav badge (Task 2 steps 6-9), layout wiring (Task 2 step 10), error-handling non-goal (unchanged `getDocPartitionsWithData` behavior, no new code needed), testing requirements from the spec's Testing section are all covered by the test steps above.
- **Placeholder scan:** no TBD/TODO markers; all steps contain full code.
- **Type consistency:** `computeDocumentAlertCounts(partitions: DocPartition[], warnDays: number): { expiredCount: number; warningCount: number }` matches its Task 1 definition and its Task 2 (layout) usage. `DocumentAlertBanner` props (`expiredCount`, `warningCount`, `warnDays`) match between component definition and layout usage. `Sidebar`'s `documentAlertCount?: number` matches its layout usage (`expiredCount + warningCount`).
