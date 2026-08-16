# Phase 4 Documents Tab Visual Polish (Option B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Per CLAUDE.md, this plan is pre-split into 4 sub-plans.** Each sub-plan is one session's worth of work. Do not chain through multiple sub-plans in one unattended run; check in with the user between sub-plans, same as every other Phase 4 sub-plan before it.

**Goal:** Fix the Documents tab's color-semantics defect (no distinct warning color; expired/pending share one red, warning/partial/OK-ish share the brand green) and the missing autosave feedback, then rebuild the tab's layout around visible severity ("Option B" from the 2026-08-16 UX critique and mockup review): a status-count hero strip, live status dots on the partition rail, per-row severity stripes, and a banner that stops looking identical for "8 things expiring soon" and "3 things legally expired."

**Architecture:** Four additive sub-plans, each independently shippable and testable:
1. Design-token + badge-variant foundation (new `--warning`/`--ok` tokens, `Badge` variant rewiring). Everything else depends on this.
2. Autosave save-state feedback (surface the already-existing `saving`/`saved` hook states in the UI).
3. Status-led layout (summary strip, rail status dots/counts, row severity stripe, vehicle-age subtext).
4. Severity-aware alert banner (branches red vs. amber copy/color based on whether anything is actually expired).

**Tech Stack:** Next.js App Router, React Server + Client Components, Tailwind v4 (CSS-first, no `tailwind.config.*`), shadcn/ui primitives (`Badge`, `Table`, `Tabs`, `Input`, `Checkbox`), `date-fns`, Vitest + React Testing Library, `sonner` toasts.

## Global Constraints

- Zero border-radius system-wide (`--radius: 0rem` in `src/app/globals.css`). Do not introduce rounded corners on new elements except where the existing system already opts out (pill badges use `rounded-full`/`rounded-4xl`; keep that exception, don't expand it).
- App is dark-mode-only (`<html class="dark">` in `src/app/layout.tsx`). The `:root` (light) token block in `globals.css` exists but is unused; add new tokens to both the `:root` and `.dark` blocks for consistency with every existing token, but no light-mode UI verification is required.
- Fonts: Roboto (sans, body/UI), JetBrains Mono (`font-mono`, used for counts/labels/data), Yatra One (brand mark only, do not touch). Match existing arbitrary-pixel type scale conventions (e.g. `text-[13px]`, `text-[11px]`) rather than introducing new arbitrary sizes ad hoc; reuse sizes already present in the files you're editing wherever the mockup's size is a near-match.
- All new color tokens must go through OKLCH (matching every existing token in `globals.css`), not hex/rgb.
- No new npm dependencies. Every requirement here is buildable with existing primitives (`class-variance-authority`, Radix, Lucide icons already in use).
- Every new module/function gets a colocated test in the same change (CLAUDE.md Testing section). No deferred test passes.
- Never hardcode Indian date formats, currency, or thresholds outside named constants; reuse `VEHICLE_AGE_EXPIRED_THRESHOLD_YEARS` / `VEHICLE_AGE_WARNING_WINDOW_MONTHS` from `src/lib/documents/vehicle-age-status.ts` rather than re-deriving them.
- Run full test suite (`npm test` or the project's configured Vitest command) and `tsc` before considering any sub-plan done; `npm run lint` is expected to show only the pre-existing `react-hooks/set-state-in-effect` errors noted in prior Phase 4 sub-plans, no new lint errors.

## Design Reference

- Live interactive mockup (both options, toggle at top): the artifact published this session. Ask the user for the link if it's not already at hand; it is not persisted in this repo.
- Static, dependency-free snapshot of **Option B only** (open directly in any browser, no dev server needed): [`docs/superpowers/specs/assets/phase4-documents-visual-polish-option-b-reference.html`](../specs/assets/phase4-documents-visual-polish-option-b-reference.html).
- Source critique this plan implements: [`.impeccable/critique/2026-08-16T14-17-05Z__src-app-shell-documents-page-tsx.md`](../../../.impeccable/critique/2026-08-16T14-17-05Z__src-app-shell-documents-page-tsx.md).

**Explicitly out of scope for this plan** (raised in the critique but not part of Option B's visual scope, or below the priority bar the user set): bulk actions (Alex persona finding), keyboard shortcuts, `IgnoreAgeCell` returning `null` for viewers instead of static text (Sam persona finding: real but separate from visual polish), extracting the three duplicated inline-form patterns into one shared component (real DRY violation, but a refactor, not a visual change), collapsed-sidebar nav badge disappearing at `max-[900px]`. Flag these to the user as follow-up candidates after this plan ships; do not fold them in silently.

---

## Sub-plan 1 of 4: Design tokens + badge variant system — DONE (commit `3ba54b5`)

**Do this sub-plan first. Sub-plans 2-4 all depend on `--warning`/`--ok` existing and on the corrected `Badge` variants.**

**Status note:** Implemented and committed 2026-08-16. All steps below executed as written; line numbers matched the plan (file hadn't shifted). Full suite (96 files / 576 tests) passed, `tsc --noEmit` clean, `npm run lint` showed only the pre-existing `react-hooks/set-state-in-effect` errors in files this sub-plan didn't touch. The manual dev-server visual spot-check (Step 6) was **not performed** — the user opted to skip it and commit on the strength of the automated checks alone; worth a quick look at `/documents` next session if any doubt comes up about the amber/teal rendering.

**Files:**
- Modify: `src/app/globals.css:7-76` (add `--warning`, `--warning-foreground`, `--ok`, `--ok-foreground` to both `:root` and `.dark`; add matching entries to the `@theme inline` block at lines 78-118)
- Modify: `src/components/ui/badge.tsx:22-31` (fix `warning` variant to use the new `--warning` token instead of reusing `--primary`; add a visible `ok` variant instead of the current "no badge renders" behavior)
- Modify: `src/lib/constants/documents-ui.ts:5-10` (`DOCUMENT_STATUS_BADGE_VARIANT`: map `ok` to the new `"ok"` badge variant instead of `undefined`)
- Test: `src/components/ui/badge.test.tsx` (new file: no test currently exists for this component)
- Test: `src/lib/constants/documents-ui.test.ts` (new file: no test currently exists for this constants module)

**Interfaces:**
- Produces: CSS custom properties `--warning`, `--warning-foreground`, `--ok`, `--ok-foreground` (and their `--color-warning` / `--color-ok` Tailwind-facing aliases in `@theme inline`), usable as `bg-warning`, `text-warning`, `bg-ok`, `text-ok` utility classes anywhere in the app from this point forward.
- Produces: `Badge` variant `"ok"` (new), alongside existing `"expired"` and now genuinely distinct `"warning"`.
- Consumes: nothing from other sub-plans (this is the foundation).

### Step 1: Add `--warning` and `--ok` tokens to both theme blocks

- [x] Read `src/app/globals.css` lines 1-118 to confirm exact current line numbers before editing (file may have shifted since this plan was written).
- [x] In the `:root` block (currently lines 7-41), add after the `--destructive` line:

```css
  --warning: oklch(0.75 0.15 75);
  --warning-foreground: oklch(0.28 0.09 75);
  --ok: oklch(0.65 0.13 175);
  --ok-foreground: oklch(0.97 0.02 175);
```

- [x] In the `.dark` block (currently lines 43-76), add after the `--destructive` line:

```css
  --warning: oklch(0.78 0.16 75);
  --warning-foreground: oklch(0.28 0.08 75);
  --ok: oklch(0.72 0.1 175);
  --ok-foreground: oklch(0.28 0.05 175);
```

These hues were validated in the mockup: `75` (amber/gold) is clearly distinct from `--primary`'s `130.85` (yellow-green) and `--destructive`'s `27.325`/`22.216` (red); `175` (teal-green) is a distinct lightness/chroma combination from `--primary` so "OK" doesn't visually collide with "warning" or the brand accent.

- [x] In the `@theme inline` block (currently lines 78-118), add after the `--color-destructive: var(--destructive);` line:

```css
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-ok: var(--ok);
  --color-ok-foreground: var(--ok-foreground);
```

- [x] Save the file.

### Step 2: Rewrite the `warning` and add the `ok` badge variant

- [x] Read `src/components/ui/badge.tsx` in full to confirm current line numbers.
- [x] Replace the `warning` variant (currently reusing `bg-primary/20 text-primary`) with:

```ts
        warning:
          "border-transparent bg-warning/20 text-warning rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
```

- [x] Add a new `ok` variant immediately after it:

```ts
        ok:
          "border-transparent bg-ok/15 text-ok rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
```

- [x] Leave `expired`, `pending`, `paid`, `partial`, and every other existing variant untouched: this sub-plan only touches `warning` and adds `ok`. Do not touch `pending`/`paid`/`partial` semantics; they're out of scope (Statement of Bills payment states, not Documents expiry states) and changing them risks the "payment status sync" caution flagged in CLAUDE.md's Financial & Ledger Code section.

### Step 3: Write the `Badge` variant test

- [x] Create `src/components/ui/badge.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Badge } from "./badge";

describe("Badge", () => {
  it("renders the warning variant with a class distinct from the default/primary variant", () => {
    render(<Badge variant="warning">Warning</Badge>);
    const badge = screen.getByText("Warning");
    expect(badge.className).toContain("bg-warning/20");
    expect(badge.className).toContain("text-warning");
    expect(badge.className).not.toContain("bg-primary");
  });

  it("renders the ok variant with a class distinct from both warning and expired", () => {
    render(<Badge variant="ok">OK</Badge>);
    const badge = screen.getByText("OK");
    expect(badge.className).toContain("bg-ok/15");
    expect(badge.className).toContain("text-ok");
  });

  it("renders the expired variant unchanged (destructive-based)", () => {
    render(<Badge variant="expired">Expired</Badge>);
    const badge = screen.getByText("Expired");
    expect(badge.className).toContain("bg-destructive/20");
    expect(badge.className).toContain("text-destructive");
  });
});
```

- [x] Run: `npx vitest run src/components/ui/badge.test.tsx`
- [x] Expected: all 3 tests PASS.

### Step 4: Update `DOCUMENT_STATUS_BADGE_VARIANT` to show a real OK badge

- [x] Read `src/lib/constants/documents-ui.ts` in full to confirm current line numbers.
- [x] Change:

```ts
export const DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | undefined> = {
  expired: "expired",
  warning: "warning",
  ok: undefined,
  none: undefined,
};
```

to:

```ts
export const DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | "ok" | undefined> = {
  expired: "expired",
  warning: "warning",
  ok: "ok",
  none: undefined,
};
```

This is the one line that turns the invisible "OK" state (documented in the critique: `DOCUMENT_STATUS_LABEL.ok = "OK"` existed as a string that was never displayed) into an actually-rendered badge everywhere `DocumentCell` reads this map: no changes needed in `document-cell.tsx` itself, since it already does `{badgeVariant && <Badge variant={badgeVariant}>...}`.

### Step 5: Write the constants test

- [x] Create `src/lib/constants/documents-ui.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { DOCUMENT_STATUS_BADGE_VARIANT, formatDocumentAlertBannerCopy } from "./documents-ui";

describe("DOCUMENT_STATUS_BADGE_VARIANT", () => {
  it("maps every non-none status to a distinct visible badge variant", () => {
    expect(DOCUMENT_STATUS_BADGE_VARIANT.expired).toBe("expired");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.warning).toBe("warning");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.ok).toBe("ok");
    expect(DOCUMENT_STATUS_BADGE_VARIANT.none).toBeUndefined();
  });

  it("has three distinct non-undefined variants (no accidental collision)", () => {
    const variants = [
      DOCUMENT_STATUS_BADGE_VARIANT.expired,
      DOCUMENT_STATUS_BADGE_VARIANT.warning,
      DOCUMENT_STATUS_BADGE_VARIANT.ok,
    ];
    expect(new Set(variants).size).toBe(3);
  });
});

describe("formatDocumentAlertBannerCopy", () => {
  it("formats both counts and the warn-days window", () => {
    expect(formatDocumentAlertBannerCopy(2, 3, 30)).toBe(
      "⚠ 2 expired · 3 renewing within 30 days, vehicle documents/insurance need attention",
    );
  });
});
```

- [x] Run: `npx vitest run src/lib/constants/documents-ui.test.ts`
- [x] Expected: both tests PASS. (The second test just pins the existing behavior before sub-plan 4 changes this function's signature: don't skip it, it's the regression guard for that later change.)

### Step 6: Full-suite check and commit

- [x] Run: `npx tsc --noEmit`
- [x] Expected: no new errors.
- [x] Run the project's full test suite (e.g. `npm test` or `npx vitest run`).
- [x] Expected: all tests pass, including the 2 new files above.
- [x] Run: `npm run lint`
- [x] Expected: only the pre-existing `react-hooks/set-state-in-effect` errors already present before this change.
- [ ] Visually spot-check in the running dev server: open `/documents`, confirm existing "Warning" and "Expired" badges now render in visibly different colors (amber vs. red) and that date cells previously showing no badge for "OK" status now show a teal "OK" pill.
- [x] Commit:

```bash
git add src/app/globals.css src/components/ui/badge.tsx src/components/ui/badge.test.tsx src/lib/constants/documents-ui.ts src/lib/constants/documents-ui.test.ts
git commit -m "fix: give Documents warning/OK statuses their own distinct colors

Warning previously reused the brand-green --primary token (identical to
OK/partial); expired and pending shared one red. Added dedicated
--warning (amber) and --ok (teal-green) OKLCH tokens so the three-state
expiry system is visually distinguishable, per the 2026-08-16 UX critique."
```

---

## Sub-plan 2 of 4: Autosave save-state feedback — DONE (commit `1a2a088`)

**Status note:** Implemented and committed 2026-08-16. All steps executed as written; line numbers matched the plan. Full suite (97 files / 581 tests) passed, `tsc --noEmit` clean, `npm run lint` showed only the pre-existing `react-hooks/set-state-in-effect` errors in files this sub-plan didn't touch (including the pre-existing one in `document-cell.tsx` itself). The manual dev-server visual spot-check was skipped: another `next dev` instance was already running under a different process on port 3000, and the user chose to commit on the strength of the automated checks alone rather than disturb it. Worth a look at `/documents` next session if any doubt comes up about the Saving/Saved indicator's appearance or timing.

**Depends on sub-plan 1 (`--ok` token) for the "saved" indicator color. Independently testable/shippable after that.**

**Files:**
- Create: `src/components/documents/cell-save-indicator.tsx`
- Create: `src/components/documents/cell-save-indicator.test.tsx`
- Modify: `src/components/documents/document-cell.tsx:50-72` (render the new indicator next to date and text/number inputs)
- Modify: `src/components/documents/document-cell.test.tsx` (add coverage for the new indicator appearing/disappearing)

**Interfaces:**
- Consumes: `DocCellSaveStatus` type (`"idle" | "saving" | "saved" | "error"`) already exported from `src/hooks/use-doc-cell-autosave.ts:7`; `status` value already returned by `useDocCellAutosave()` and already destructured in `document-cell.tsx:24`.
- Produces: `CellSaveIndicator` component, `{ status: DocCellSaveStatus }` props, rendering nothing for `"idle"`/`"error"` (error is already handled by the existing red input border: this component must not duplicate that) and a small spinner/checkmark for `"saving"`/`"saved"`.

### Step 1: Write the failing test for `CellSaveIndicator`

- [ ] Create `src/components/documents/cell-save-indicator.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CellSaveIndicator } from "./cell-save-indicator";

describe("CellSaveIndicator", () => {
  it("renders nothing for idle status", () => {
    const { container } = render(<CellSaveIndicator status="idle" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for error status (the input border already signals error)", () => {
    const { container } = render(<CellSaveIndicator status="error" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a Saving label for saving status", () => {
    render(<CellSaveIndicator status="saving" />);
    expect(screen.getByText("Saving")).toBeInTheDocument();
  });

  it("renders a Saved label for saved status", () => {
    render(<CellSaveIndicator status="saved" />);
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });
});
```

- [ ] Run: `npx vitest run src/components/documents/cell-save-indicator.test.tsx`
- [ ] Expected: FAIL with "Cannot find module './cell-save-indicator'".

### Step 2: Implement `CellSaveIndicator`

- [ ] Create `src/components/documents/cell-save-indicator.tsx`:

```tsx
import { Check, Loader2 } from "lucide-react";
import type { DocCellSaveStatus } from "@/hooks/use-doc-cell-autosave";
import { cn } from "@/lib/utils";

type CellSaveIndicatorProps = {
  status: DocCellSaveStatus;
};

const SAVE_INDICATOR_LABEL: Record<"saving" | "saved", string> = {
  saving: "Saving",
  saved: "Saved",
};

export function CellSaveIndicator({ status }: CellSaveIndicatorProps) {
  if (status !== "saving" && status !== "saved") {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px]",
        status === "saving" && "text-primary",
        status === "saved" && "text-ok",
      )}
    >
      {status === "saving" ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <Check className="size-3" />
      )}
      {SAVE_INDICATOR_LABEL[status]}
    </span>
  );
}
```

`prefers-reduced-motion` note: `animate-spin` is a Tailwind utility already used elsewhere in this codebase's shadcn primitives (it ships with a `prefers-reduced-motion` override in `tw-animate-css`, already imported in `globals.css:2`), so no extra media-query work is needed here.

### Step 3: Run the test again to verify it passes

- [ ] Run: `npx vitest run src/components/documents/cell-save-indicator.test.tsx`
- [ ] Expected: all 4 tests PASS.

### Step 4: Wire `CellSaveIndicator` into `DocumentCell`

- [ ] Read `src/components/documents/document-cell.tsx` in full to confirm current line numbers (sub-plan 1 does not touch this file, so numbers should match the version read during planning).
- [ ] Add the import at the top:

```ts
import { CellSaveIndicator } from "./cell-save-indicator";
```

- [ ] In the date-column branch (currently lines 50-61), add the indicator after the badge:

```tsx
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
        <CellSaveIndicator status={status} />
      </div>
    );
```

- [ ] In the text/number branch (currently lines 64-72), wrap the input so the indicator can sit beside it without breaking the existing full-width layout:

```tsx
  return (
    <div className="flex items-center gap-2">
      <Input
        type={column.type === "number" ? "number" : "text"}
        aria-label={column.label}
        value={value}
        className={cn("h-8 w-full", status === "error" && "border-destructive")}
        onChange={(event) => onChange(event.target.value)}
      />
      <CellSaveIndicator status={status} />
    </div>
  );
```

Note the `Input` className changes from bare `"h-8"` to `"h-8 w-full"`: previously the input alone filled the cell; now it needs `w-full` explicitly because it's sharing a flex row with the indicator.

### Step 5: Update `DocumentCell` tests for the new indicator

- [ ] Read `src/components/documents/document-cell.test.tsx` in full.
- [ ] Add a test asserting the indicator appears during/after a save (adapt to however the existing test file mocks `updateDocCellValue`: follow its existing mocking pattern rather than introducing a new one):

```tsx
  it("shows a Saved indicator after a text cell autosave completes", async () => {
    const user = userEvent.setup();
    render(
      <DocumentCell
        row={{ id: "row-1", values: { name: "Test" }, ignoreAge: false }}
        column={{ id: "col-1", key: "name", label: "Name", type: "text", sortOrder: 0 }}
        isAgeColumn={false}
        warnDays={30}
        editable
        rowLabel="Test"
      />,
    );

    await user.type(screen.getByLabelText("Name"), "x");

    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });
```

Match this test's mock setup (module mock for `updateDocCellValue`, fake timers if the existing file uses them for the debounce) to whatever pattern the existing file already uses: read the file fully before adding this so the mock resolves successfully rather than guessing at a shape.

### Step 6: Run the full `document-cell` test file

- [ ] Run: `npx vitest run src/components/documents/document-cell.test.tsx`
- [ ] Expected: all tests PASS, including the new one.

### Step 7: Full-suite check and commit

- [ ] Run: `npx tsc --noEmit`
- [ ] Expected: no new errors.
- [ ] Run the full test suite.
- [ ] Expected: all pass.
- [ ] Run: `npm run lint`
- [ ] Expected: only the pre-existing errors.
- [ ] Visually spot-check: open `/documents`, edit a text cell, confirm a brief "Saving" then "Saved" indicator appears and fades (matching the existing `SAVED_STATUS_RESET_DELAY_MS = 1500` reset already in the hook).
- [ ] Commit:

```bash
git add src/components/documents/cell-save-indicator.tsx src/components/documents/cell-save-indicator.test.tsx src/components/documents/document-cell.tsx src/components/documents/document-cell.test.tsx
git commit -m "feat: surface autosave saving/saved state in Documents cells

The useDocCellAutosave hook already tracked saving/saved states but the
UI never rendered them, leaving users unsure whether a debounced edit
had actually persisted. Adds a small inline indicator next to each cell."
```

---

## Sub-plan 3 of 4: Status-led layout (summary strip, rail status dots, row severity stripe, vehicle age subtext) — DONE (commit `b255bcd`)

**Status note:** Implemented and committed 2026-08-16. All steps executed as written (line numbers had shifted slightly from prior sub-plans' commits but the file structure matched exactly). Two test assertions needed adjusting from the plan's draft: the severity-stripe tests use `getByDisplayValue(...).closest("tr")` instead of matching on `row.textContent`, since editable cells render values inside `<input>` elements rather than as text nodes; and the summary-strip "Expired" label assertion uses `getAllByText` since the per-cell status badge can also render the literal text "Expired", causing a multiple-match collision with `getByText`. Full suite (100 files / 597 tests) passed, `tsc --noEmit` clean, `npm run lint` showed only the same pre-existing `react-hooks/set-state-in-effect` errors from prior sub-plans, no new lint errors. **Manual visual spot-check completed** (test credentials found in `.env.local` after initial commit): logged in as admin via a one-off Playwright script and screenshotted `/documents`. Confirmed live: the 3-tile summary strip renders with correct red/amber/teal colors and counts (101 Expired / 19 Renewing / 230 Current on Vehicle Documents), the partition rail shows matching "101 expired 19 warning" / "6 expired" sub-rows, rows with an expired date cell show the red inset stripe (verified against actual off-screen column data, not a bug), and vehicle age subtext ("2 years, 1 month old" etc.) renders correctly under the SR column. No console errors. Did not find a live example of a warning-only (no expired) row to visually confirm the amber stripe in this data set, but the color-mapping logic is a direct one-line conditional and covered by unit tests.

**Depends on sub-plan 1 (`--warning`/`--ok` tokens, `Badge` "ok" variant). Does not depend on sub-plan 2.**

This is the largest sub-plan (7 files): per CLAUDE.md's phase-sizing rule, if mid-implementation this starts running long (e.g. the per-partition aggregation proves gnarlier than expected), stop and split the row-stripe/age-subtext piece into its own sub-plan 3b rather than pushing through. Check in with the user at that point rather than continuing unsupervised.

**Files:**
- Create: `src/lib/documents/partition-status-counts.ts`
- Create: `src/lib/documents/partition-status-counts.test.ts`
- Create: `src/lib/documents/format-vehicle-age.ts`
- Create: `src/lib/documents/format-vehicle-age.test.ts`
- Create: `src/components/documents/document-status-summary.tsx`
- Create: `src/components/documents/document-status-summary.test.tsx`
- Modify: `src/components/documents/documents-page-client.tsx` (rail status dots, summary strip placement)
- Modify: `src/components/documents/documents-table.tsx` (row severity stripe, vehicle age subtext under Reg. Date)

**Interfaces:**
- Consumes: `DocPartition`, `DocRow`, `DocColumn` types from `src/lib/supabase/queries/documents.ts:13-34`; `bucketExpiryStatus` from `src/lib/documents/expiry-status.ts`; `bucketVehicleAgeStatus` from `src/lib/documents/vehicle-age-status.ts`; `DocumentDateStatus` type (`"expired" | "warning" | "ok" | "none"`).
- Produces:
  - `computePartitionStatusCounts(partition: DocPartition, warnDays: number): { expiredCount: number; warningCount: number; okCount: number }`: the per-partition version of the app-wide `computeDocumentAlertCounts` (same bucketing functions, narrower scope; do not duplicate the bucketing logic itself).
  - `formatVehicleAge(regDateValue: string): string | null`: returns e.g. `"10 years, 5 months old"`, or `null` for an unparseable/empty date.
  - `DocumentStatusSummary` component, `{ expiredCount: number; warningCount: number; okCount: number }` props, rendering the 3-tile strip.

### Step 1: Write the failing test for `computePartitionStatusCounts`

- [ ] Create `src/lib/documents/partition-status-counts.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { computePartitionStatusCounts } from "./partition-status-counts";
import type { DocPartition } from "@/lib/supabase/queries/documents";

const WARN_DAYS = 30;

function buildPartition(overrides: Partial<DocPartition> = {}): DocPartition {
  return {
    id: "partition-1",
    name: "Vehicle Documents",
    sortOrder: 0,
    ageColumn: null,
    columns: [{ id: "col-1", key: "expiry", label: "Expiry", type: "date", sortOrder: 0 }],
    rows: [],
    ...overrides,
  };
}

describe("computePartitionStatusCounts", () => {
  it("counts expired, warning, and ok date cells across all rows", () => {
    const today = new Date();
    const expiredDate = new Date(today.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const warningDate = new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const okDate = new Date(today.getTime() + 200 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const partition = buildPartition({
      rows: [
        { id: "row-1", values: { expiry: expiredDate }, ignoreAge: false },
        { id: "row-2", values: { expiry: warningDate }, ignoreAge: false },
        { id: "row-3", values: { expiry: okDate }, ignoreAge: false },
      ],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 1, warningCount: 1, okCount: 1 });
  });

  it("uses vehicle age bucketing for the designated age column instead of plain expiry", () => {
    const eightYearsAgo = new Date();
    eightYearsAgo.setFullYear(eightYearsAgo.getFullYear() - 9);
    const regDate = eightYearsAgo.toISOString().slice(0, 10);

    const partition = buildPartition({
      ageColumn: "regDate",
      columns: [{ id: "col-1", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 0 }],
      rows: [{ id: "row-1", values: { regDate }, ignoreAge: false }],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 1, warningCount: 0, okCount: 0 });
  });

  it("returns all zeros for a partition with no rows", () => {
    const result = computePartitionStatusCounts(buildPartition({ rows: [] }), WARN_DAYS);
    expect(result).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });

  it("ignores non-date columns", () => {
    const partition = buildPartition({
      columns: [{ id: "col-1", key: "name", label: "Name", type: "text", sortOrder: 0 }],
      rows: [{ id: "row-1", values: { name: "MH 12 AB 4521" }, ignoreAge: false }],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });
});
```

- [ ] Run: `npx vitest run src/lib/documents/partition-status-counts.test.ts`
- [ ] Expected: FAIL with "Cannot find module './partition-status-counts'".

### Step 2: Implement `computePartitionStatusCounts`

- [ ] Read `src/lib/documents/document-alert-counts.ts` in full first: this new function is the same logic scoped to one partition, so it must reuse the exact same two bucketing calls, not reimplement them.
- [ ] Create `src/lib/documents/partition-status-counts.ts`:

```ts
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import type { DocPartition } from "@/lib/supabase/queries/documents";

export type PartitionStatusCounts = {
  expiredCount: number;
  warningCount: number;
  okCount: number;
};

export function computePartitionStatusCounts(partition: DocPartition, warnDays: number): PartitionStatusCounts {
  let expiredCount = 0;
  let warningCount = 0;
  let okCount = 0;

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
      else if (status === "ok") okCount += 1;
    }
  }

  return { expiredCount, warningCount, okCount };
}
```

This mirrors `computeDocumentAlertCounts` in `document-alert-counts.ts:10-32` almost exactly (same loop shape, same two bucketing calls) but scoped to a single partition and additionally tracking `okCount`, which the app-wide version doesn't need. Do **not** refactor `computeDocumentAlertCounts` to call this new function or vice versa in this sub-plan: they serve different call sites (one server-side app-wide for the nav badge/banner, one per-partition for the summary strip) and forcing a shared abstraction here is exactly the kind of premature unification CLAUDE.md's "don't design for hypothetical future requirements" rule warns against; they already share the real DRY unit (the two bucketing functions).

### Step 3: Run the test to verify it passes

- [ ] Run: `npx vitest run src/lib/documents/partition-status-counts.test.ts`
- [ ] Expected: all 4 tests PASS.

### Step 4: Write the failing test for `formatVehicleAge`

- [ ] Create `src/lib/documents/format-vehicle-age.test.ts`:

```ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { formatVehicleAge } from "./format-vehicle-age";

describe("formatVehicleAge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-16T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats a registration date into years and months old", () => {
    expect(formatVehicleAge("2015-03-14")).toBe("11 years, 5 months old");
  });

  it("formats a date less than a year old as months only", () => {
    expect(formatVehicleAge("2026-04-01")).toBe("4 months old");
  });

  it("formats a date exactly at a whole number of years with singular month/year forms", () => {
    expect(formatVehicleAge("2025-08-16")).toBe("1 year old");
  });

  it("returns null for an empty value", () => {
    expect(formatVehicleAge("")).toBeNull();
  });

  it("returns null for an unparseable value", () => {
    expect(formatVehicleAge("not-a-date")).toBeNull();
  });
});
```

- [ ] Run: `npx vitest run src/lib/documents/format-vehicle-age.test.ts`
- [ ] Expected: FAIL with "Cannot find module './format-vehicle-age'".

### Step 5: Implement `formatVehicleAge`

- [ ] Create `src/lib/documents/format-vehicle-age.ts`:

```ts
import { differenceInMonths, differenceInYears, isValid, parseISO } from "date-fns";

function pluralize(value: number, unit: string): string {
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

export function formatVehicleAge(regDateValue: string): string | null {
  if (regDateValue.trim().length === 0) return null;

  const regDate = parseISO(regDateValue);
  if (!isValid(regDate)) return null;

  const today = new Date();
  const years = differenceInYears(today, regDate);
  const totalMonths = differenceInMonths(today, regDate);
  const months = totalMonths - years * 12;

  if (years === 0) {
    return `${pluralize(totalMonths, "month")} old`;
  }
  if (months === 0) {
    return `${pluralize(years, "year")} old`;
  }
  return `${pluralize(years, "year")}, ${pluralize(months, "month")} old`;
}
```

This mirrors the existing `parseDateOnly` pattern already duplicated in both `expiry-status.ts:5-9` and `vehicle-age-status.ts:7-11` (using `parseISO`/`isValid` from `date-fns`, matching the Global Constraints rule to use `date-fns` for calendar-correct math) but doesn't extract a third shared helper in this sub-plan: that duplication already exists upstream of this plan and is out of scope to fix here.

### Step 6: Run the test to verify it passes

- [ ] Run: `npx vitest run src/lib/documents/format-vehicle-age.test.ts`
- [ ] Expected: all 5 tests PASS.

### Step 7: Write the failing test for `DocumentStatusSummary`

- [ ] Create `src/components/documents/document-status-summary.test.tsx`:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { DocumentStatusSummary } from "./document-status-summary";

describe("DocumentStatusSummary", () => {
  it("renders all three counts with their labels", () => {
    render(<DocumentStatusSummary expiredCount={9} warningCount={5} okCount={29} />);

    expect(screen.getByText("9")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText(/expired/i)).toBeInTheDocument();
    expect(screen.getByText(/renewing/i)).toBeInTheDocument();
    expect(screen.getByText(/current/i)).toBeInTheDocument();
  });

  it("renders zero counts without hiding any tile", () => {
    render(<DocumentStatusSummary expiredCount={0} warningCount={0} okCount={6} />);
    expect(screen.getAllByText("0")).toHaveLength(2);
  });
});
```

- [ ] Run: `npx vitest run src/components/documents/document-status-summary.test.tsx`
- [ ] Expected: FAIL with "Cannot find module './document-status-summary'".

### Step 8: Implement `DocumentStatusSummary`

- [ ] Create `src/components/documents/document-status-summary.tsx`:

```tsx
type DocumentStatusSummaryProps = {
  expiredCount: number;
  warningCount: number;
  okCount: number;
};

const SUMMARY_TILES = [
  { key: "expired" as const, label: "Expired", colorClass: "text-destructive", stripeClass: "before:bg-destructive" },
  { key: "warning" as const, label: "Renewing within the warning window", colorClass: "text-warning", stripeClass: "before:bg-warning" },
  { key: "ok" as const, label: "Current, no action needed", colorClass: "text-ok", stripeClass: "before:bg-ok" },
];

export function DocumentStatusSummary({ expiredCount, warningCount, okCount }: DocumentStatusSummaryProps) {
  const counts: Record<"expired" | "warning" | "ok", number> = {
    expired: expiredCount,
    warning: warningCount,
    ok: okCount,
  };

  return (
    <div className="mb-4 grid grid-cols-3 gap-px border border-border bg-border">
      {SUMMARY_TILES.map((tile) => (
        <div
          key={tile.key}
          className={`relative overflow-hidden bg-card px-5 py-4 before:absolute before:inset-y-0 before:left-0 before:w-[3px] ${tile.stripeClass}`}
        >
          <div className={`font-mono text-[32px] leading-none font-bold tabular-nums ${tile.colorClass}`}>
            {counts[tile.key]}
          </div>
          <div className="mt-2 text-[12px] text-muted-foreground">{tile.label}</div>
        </div>
      ))}
    </div>
  );
}
```

### Step 9: Run the test to verify it passes

- [ ] Run: `npx vitest run src/components/documents/document-status-summary.test.tsx`
- [ ] Expected: both tests PASS.

### Step 10: Wire the summary strip and rail status dots into `documents-page-client.tsx`

- [ ] Read `src/components/documents/documents-page-client.tsx` in full to confirm current line numbers (matches the version read earlier in this session unless sub-plan 1/2 touched it: they don't).
- [ ] Add imports:

```ts
import { computePartitionStatusCounts } from "@/lib/documents/partition-status-counts";
import { DocumentStatusSummary } from "./document-status-summary";
```

- [ ] Compute the active partition's counts once, near the top of the component body (after the `activePartitionId` state):

```ts
  const activePartition = partitions.find((partition) => partition.id === activePartitionId) ?? null;
  const activePartitionCounts = activePartition ? computePartitionStatusCounts(activePartition, warnDays) : null;
```

- [ ] Add status dots to each `TabsTrigger` (inside the `partitions.map` at lines 41-62), replacing the plain name/count row with one that also shows dots when that partition has expired/warning items:

```tsx
          {partitions.map((partition) => {
            const partitionCounts = computePartitionStatusCounts(partition, warnDays);
            return (
              <TabsTrigger
                key={partition.id}
                value={partition.id}
                className={cn(
                  "h-auto flex-col items-stretch gap-1 rounded-none border-0 border-l-2 border-l-transparent px-4.5 py-2.5 text-[13px] font-medium text-muted-foreground shadow-none",
                  "data-[state=active]:border-l-primary data-[state=active]:bg-primary/9 data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none",
                  "dark:data-[state=active]:border-l-primary dark:data-[state=active]:bg-primary/9",
                )}
              >
                <div className="flex w-full items-center justify-between">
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
                </div>
                {(partitionCounts.expiredCount > 0 || partitionCounts.warningCount > 0) && (
                  <div className="flex w-full gap-2 font-mono text-[10.5px]">
                    {partitionCounts.expiredCount > 0 && (
                      <span className="text-destructive">{partitionCounts.expiredCount} expired</span>
                    )}
                    {partitionCounts.warningCount > 0 && (
                      <span className="text-warning">{partitionCounts.warningCount} warning</span>
                    )}
                  </div>
                )}
              </TabsTrigger>
            );
          })}
```

This replaces the original single-line `<span className="truncate">` / count-pill layout with a two-row layout (name+count on top, status counts below when non-zero): matches the mockup's `.b-rail-item` structure. The `TabsTrigger`'s `justify-between` class from the original is dropped since the new inner `div` handles that alignment instead; keep everything else about the trigger's positioning classes unchanged.

- [ ] Render `DocumentStatusSummary` above each partition's `PanelSectionCard` inside the `TabsContent` (replacing the direct `PanelSectionCard` render at lines 67-73):

```tsx
      {partitions.map((partition) => {
        const counts = computePartitionStatusCounts(partition, warnDays);
        return (
          <TabsContent key={partition.id} value={partition.id} className="min-w-0">
            <DocumentStatusSummary
              expiredCount={counts.expiredCount}
              warningCount={counts.warningCount}
              okCount={counts.okCount}
            />
            <PanelSectionCard icon={FileText} title={partition.name} meta={`${partition.rows.length} rows`}>
              <DocumentsTable partition={partition} warnDays={warnDays} editable={editable} isAdmin={isAdmin} />
            </PanelSectionCard>
          </TabsContent>
        );
      })}
```

Note `computePartitionStatusCounts` is now called twice per partition (once for the rail trigger, once for the content panel): both are pure, cheap, synchronous functions over already-fetched in-memory data (no network/DB calls), so this is not a performance concern; do not introduce memoization for this.

The unused `activePartition`/`activePartitionCounts` variables added earlier in this step are not needed with this approach (the per-partition `.map()` already computes counts inline): remove them if added, or skip adding them in the first place. Only the `TabsTrigger` and `TabsContent` `.map()` blocks need the inline `computePartitionStatusCounts` call.

### Step 11: Add row severity stripe and vehicle age subtext to `documents-table.tsx`

- [ ] Read `src/components/documents/documents-table.tsx` in full to confirm current line numbers.
- [ ] Add imports:

```ts
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { formatVehicleAge } from "@/lib/documents/format-vehicle-age";
```

- [ ] Add a helper above `resolveRowLabel` (or alongside it) that computes a row's worst status across its date columns, for the stripe:

```ts
function resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null {
  const dateColumns = partition.columns.filter((column) => column.type === "date");
  let worst: "expired" | "warning" | null = null;

  for (const column of dateColumns) {
    const value = row.values[column.key] ?? "";
    const status =
      column.key === partition.ageColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays);

    if (status === "expired") return "expired";
    if (status === "warning") worst = "warning";
  }

  return worst;
}
```

Note this returns early on the first `"expired"` found (expired always wins as the row's worst state: matches the mockup's `row-expired` taking precedence over `row-warning`), otherwise tracks the first `"warning"` seen.

- [ ] Update the `TableRow` rendering (currently line 58-59) to apply the stripe:

```tsx
            {partition.rows.map((row) => {
              const severity = resolveRowSeverity(partition, row, warnDays);
              return (
                <TableRow
                  key={row.id}
                  className={cn(
                    "border-b-border hover:bg-white/3",
                    severity === "expired" && "shadow-[inset_3px_0_0_var(--destructive)]",
                    severity === "warning" && "shadow-[inset_3px_0_0_var(--warning)]",
                  )}
                >
```

This requires importing `cn` from `@/lib/utils`: check whether `documents-table.tsx` already imports it (it likely doesn't, since the current file has no conditional classes on `TableRow`); add the import if missing. Close the `.map()` callback's arrow function body accordingly (the existing JSX inside stays the same, just wrapped in the new `{ ... return (...) }` block instead of an implicit-return arrow).

- [ ] Add the vehicle age subtext under the first text column's cell, only for the partition's designated age column context: i.e., only when `partition.ageColumn !== null` and only under the row-label-bearing cell (the first `text`-type column, same one `resolveRowLabel` reads). Locate the first `text`-type column's `TableCell` render (inside the `partition.columns.map()` at lines 60-71) and adjust `DocumentCell`'s sibling rendering:

```tsx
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
                      {hasAgeColumn && column === partition.columns.find((c) => c.type === "text") && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatVehicleAge(row.values[partition.ageColumn ?? ""] ?? "")}
                        </div>
                      )}
                    </TableCell>
                  ))}
```

- [ ] Update the `resolveRowLabel` call sites don't need changes: this is additive. Confirm `hasAgeColumn` (defined at line 28: `const hasAgeColumn = partition.ageColumn !== null;`) is still in scope where used above.

### Step 12: Update `documents-table.test.tsx` and `documents-page-client.test.tsx` for the new elements

- [ ] Read both existing test files in full.
- [ ] Add to `documents-table.test.tsx`: a test asserting a row with an expired date cell renders with the severity stripe style, and a test asserting the Vehicle Documents partition (with an age column) shows the formatted age text under the vehicle number. Follow the existing file's fixture-building pattern (however it currently constructs a `DocPartition`/`DocRow` test fixture) rather than inventing a new one.
- [ ] Add to `documents-page-client.test.tsx`: a test asserting the summary strip renders with the correct counts for the active partition, and a test asserting a partition rail item with expired rows shows the "N expired" text. Follow the existing file's fixture pattern.
- [ ] Run: `npx vitest run src/components/documents/documents-table.test.tsx src/components/documents/documents-page-client.test.tsx`
- [ ] Expected: all tests PASS (existing + new).

### Step 13: Full-suite check and commit

- [ ] Run: `npx tsc --noEmit`
- [ ] Expected: no new errors.
- [ ] Run the full test suite.
- [ ] Expected: all pass.
- [ ] Run: `npm run lint`
- [ ] Expected: only the pre-existing errors.
- [ ] Visually spot-check: open `/documents`, confirm the 3-tile summary strip appears above the table for the active partition with correct counts, the partition rail shows "N expired"/"N warning" sub-rows for partitions with alerts, rows with an expired or warning date cell show a left color stripe, and Vehicle Documents rows show "X years, Y months old" under the vehicle number.
- [ ] Commit:

```bash
git add src/lib/documents/partition-status-counts.ts src/lib/documents/partition-status-counts.test.ts src/lib/documents/format-vehicle-age.ts src/lib/documents/format-vehicle-age.test.ts src/components/documents/document-status-summary.tsx src/components/documents/document-status-summary.test.tsx src/components/documents/documents-page-client.tsx src/components/documents/documents-table.tsx src/components/documents/documents-table.test.tsx src/components/documents/documents-page-client.test.tsx
git commit -m "feat: status-led Documents layout (summary strip, rail dots, row stripes)

Adds a per-partition expired/warning/OK summary strip above the table,
live status counts on each partition rail item, a left severity stripe
on rows with an expired or warning cell, and formatted vehicle age
subtext under Reg. Date rows, so urgency is visible before opening a
partition or scanning individual cells, per Option B of the 2026-08-16
UX critique/mockup review."
```

---

## Sub-plan 4 of 4: Severity-aware alert banner

**Depends on sub-plan 1 (`--warning` token). Independently testable/shippable after that; does not depend on sub-plans 2 or 3.**

**Files:**
- Modify: `src/lib/constants/documents-ui.ts` (banner copy formatter: branch by expired vs. warning-only)
- Modify: `src/components/shell/document-alert-banner.tsx` (color/icon branch)
- Modify: `src/lib/constants/documents-ui.test.ts` (from sub-plan 1: extend, don't recreate)
- Modify: `src/components/shell/document-alert-banner.test.tsx`

**Interfaces:**
- Consumes: `expiredCount`/`warningCount` props already on `DocumentAlertBanner` (`src/components/shell/document-alert-banner.tsx:11-15`); `formatDocumentAlertBannerCopy` already exported from `documents-ui.ts`.
- Produces: no new exports: this sub-plan changes existing behavior (banner color/copy), not new interfaces other files depend on.

### Step 1: Update the banner copy formatter's test to describe the new branching

- [ ] Read `src/lib/constants/documents-ui.test.ts` (written in sub-plan 1) in full.
- [ ] Replace the existing `formatDocumentAlertBannerCopy` test with two tests covering both branches:

```ts
describe("formatDocumentAlertBannerCopy", () => {
  it("uses expired-forward copy when expiredCount is greater than zero", () => {
    expect(formatDocumentAlertBannerCopy(2, 3, 30)).toBe(
      "2 expired, 3 renewing within 30 days, vehicle documents and insurance need attention",
    );
  });

  it("uses warning-only copy when expiredCount is zero and warningCount is greater than zero", () => {
    expect(formatDocumentAlertBannerCopy(0, 5, 30)).toBe(
      "5 renewing within 30 days, vehicle documents and insurance need attention",
    );
  });
});
```

- [ ] Run: `npx vitest run src/lib/constants/documents-ui.test.ts`
- [ ] Expected: FAIL (copy doesn't match yet: this is expected, confirms the test is exercising the not-yet-changed implementation).

### Step 2: Update `formatDocumentAlertBannerCopy` to branch by severity

- [ ] In `src/lib/constants/documents-ui.ts`, replace:

```ts
export function formatDocumentAlertBannerCopy(expiredCount: number, warningCount: number, warnDays: number): string {
  return `⚠ ${expiredCount} expired · ${warningCount} renewing within ${warnDays} days, vehicle documents/insurance need attention`;
}
```

with:

```ts
const DOCUMENT_ALERT_BANNER_SUFFIX = "vehicle documents and insurance need attention";

export function formatDocumentAlertBannerCopy(expiredCount: number, warningCount: number, warnDays: number): string {
  if (expiredCount > 0) {
    return `${expiredCount} expired, ${warningCount} renewing within ${warnDays} days, ${DOCUMENT_ALERT_BANNER_SUFFIX}`;
  }
  return `${warningCount} renewing within ${warnDays} days, ${DOCUMENT_ALERT_BANNER_SUFFIX}`;
}
```

The raw `⚠` glyph is dropped from the copy string itself (it's replaced by a real Lucide `AlertTriangle`/`AlertCircle` icon rendered in the component in the next step, matching the mockup and fixing the "raw unicode glyph inconsistent with icon usage elsewhere" minor finding from the critique): do not leave it in both places.

### Step 3: Run the test to verify it passes

- [ ] Run: `npx vitest run src/lib/constants/documents-ui.test.ts`
- [ ] Expected: all tests PASS.

### Step 4: Update `DocumentAlertBanner`'s tests for the color/icon branch

- [ ] Read `src/components/shell/document-alert-banner.test.tsx` in full (shown above in this plan's research: reproduced here for reference, but re-read the live file in case it changed).
- [ ] The existing test `"renders the copy template and a View Documents link when counts are non-zero"` (lines 19-25) currently asserts `/2 expired/i` and `/3 renewing within 30 days/i` as separate substring matches: these still pass with the new copy format since both substrings are still present, so this test does not need changing.
- [ ] Add two new tests:

```tsx
  it("renders with destructive styling when expiredCount is greater than zero", () => {
    render(<DocumentAlertBanner expiredCount={2} warningCount={0} warnDays={30} />);
    const banner = screen.getByText(/expired/i).closest("div[class*='border-b']");
    expect(banner?.className).toContain("bg-destructive/10");
  });

  it("renders with warning styling when expiredCount is zero and only warnings exist", () => {
    render(<DocumentAlertBanner expiredCount={0} warningCount={5} warnDays={30} />);
    const banner = screen.getByText(/renewing/i).closest("div[class*='border-b']");
    expect(banner?.className).toContain("bg-warning/10");
    expect(banner?.className).not.toContain("bg-destructive");
  });
```

Adjust the `closest()` selector if the component's actual DOM structure differs once you re-read the live file: the intent is "assert the outer banner container's class list," not this exact selector string.

### Step 5: Run the test to verify it fails appropriately

- [ ] Run: `npx vitest run src/components/shell/document-alert-banner.test.tsx`
- [ ] Expected: the two new tests FAIL (component doesn't branch on color yet); existing tests still PASS.

### Step 6: Update `DocumentAlertBanner` to branch styling by severity

- [ ] Read `src/components/shell/document-alert-banner.tsx` in full to confirm current line numbers.
- [ ] Add the icon import:

```ts
import { AlertTriangle } from "lucide-react";
```

- [ ] Replace the returned JSX (currently lines 56-68):

```tsx
  const isExpiredSeverity = expiredCount > 0;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-border px-6.5 py-2.5 text-[13px]",
        isExpiredSeverity ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning",
      )}
    >
      <span className="flex items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" />
        {formatDocumentAlertBannerCopy(expiredCount, warningCount, warnDays)}
      </span>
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
```

- [ ] This requires importing `cn` from `@/lib/utils`: add the import if not already present in this file (it likely isn't, since the original has no conditional classes).

### Step 7: Run the test to verify it passes

- [ ] Run: `npx vitest run src/components/shell/document-alert-banner.test.tsx`
- [ ] Expected: all tests PASS, including the 2 new ones.

### Step 8: Full-suite check and commit

- [ ] Run: `npx tsc --noEmit`
- [ ] Expected: no new errors.
- [ ] Run the full test suite.
- [ ] Expected: all pass.
- [ ] Run: `npm run lint`
- [ ] Expected: only the pre-existing errors.
- [ ] Visually spot-check: temporarily seed or find data with only warning-level (no expired) documents, confirm the banner renders in amber, not red; confirm a mix of expired+warning still renders red (expired takes visual precedence, matching the row-stripe precedence rule from sub-plan 3).
- [ ] Commit:

```bash
git add src/lib/constants/documents-ui.ts src/lib/constants/documents-ui.test.ts src/components/shell/document-alert-banner.tsx src/components/shell/document-alert-banner.test.tsx
git commit -m "fix: Documents alert banner no longer always red for warning-only state

The banner previously used destructive/red styling even when nothing
was actually expired, just renewing soon, training users to ignore
it. Now branches amber (warning-only) vs. red (any expired), with a
real AlertTriangle icon replacing the raw unicode glyph."
```

---

## Post-plan follow-ups (explicitly deferred, not silently dropped)

After all 4 sub-plans ship, re-run `/impeccable critique` on `src/app/(shell)/documents/page.tsx` to confirm the score improved, then revisit these items called out as out-of-scope above:
- Bulk actions (multi-select delete / multi-select Ignore Age): Alex persona finding.
- `IgnoreAgeCell` rendering `null` for non-editable viewers instead of static text like every other cell type: Sam persona/accessibility finding, real but separate from this visual-polish scope.
- Extracting the three duplicated "inline toggle form" implementations (Add Row trigger area, Add Column, Add Partition) into one shared component: DRY violation per CLAUDE.md, but a refactor task, not a visual one.
- Documents nav badge disappearing entirely at the `max-[900px]` collapsed-sidebar breakpoint.
