# Dashboard Stat Tile "Hero Rail" Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the Dashboard's 6 stat tiles from a plain shadcn `Card` grid into a single joined "Hero Rail" panel — accent bar, icon chip, monospace value, uppercase label — with zero changes to the underlying data.

**Architecture:** `StatTile` gains a required `icon` prop and is rewritten from a `Card`-based layout to a plain-`div` layout matching the joined-panel anatomy. `DashboardStatTiles` changes its grid from gapped cards to a bordered, divided grid. `DASHBOARD_STAT_TILES` gains an `icon` field per tile. No changes to `computeDashboardStats`, `DashboardStats`, `get-active-shipments-for-dashboard.ts`, or the page component's data flow.

**Tech Stack:** Next.js (App Router) + React + TypeScript, Tailwind CSS (v4, `--radius: 0`), `lucide-react` (`^1.31.0`), Vitest + Testing Library.

## Global Constraints

- No new dependencies — `lucide-react` is already installed; no other library needed.
- No trend badges, no context sublines, no invented metrics — value/label/icon/tone only, per the approved spec ([docs/superpowers/specs/2026-08-13-dashboard-stat-tile-hero-rail-design.md](../specs/2026-08-13-dashboard-stat-tile-hero-rail-design.md)).
- `computeDashboardStats`, `DashboardStats`, and the Dashboard page's server-side data fetch are unchanged — this is a pure presentation change over the same 6 numbers.
- Money values still go through `formatCurrency` (INR, no decimals); `totalShipments` stays a plain integer — unchanged from today's `formatTileValue` logic in `dashboard-stat-tiles.tsx`.
- Tone rule unchanged: `warning` on Balance Due, Total Shortage, Toll Pending; `default` on the other 3.
- Run the full test suite (`npm test` or the project's existing Vitest command) and `tsc` before considering any task done; all must pass, no loosened/removed tests.
- No magic strings for icon-derived CSS classes in tests — use `lucide-<icon-name>` only where already established as the lucide-react convention (verified below), not invented.

---

### Task 1: Add `icon` to `DASHBOARD_STAT_TILES` config

**Files:**
- Modify: `src/lib/constants/dashboard.ts`
- Test: `src/lib/constants/dashboard.test.ts`

**Interfaces:**
- Consumes: nothing new — `DashboardStats` type already exists in `src/lib/dashboard/compute-dashboard-stats.ts`; `StatTileTone` already exists in `src/components/dashboard/stat-tile.tsx`.
- Produces: `DashboardTileConfig` gains `icon: LucideIcon`. `DASHBOARD_STAT_TILES` entries each carry a real `lucide-react` icon component:
  - `totalShipments` → `Truck`
  - `totalBilled` → `Receipt`
  - `received` → `CheckCircle2`
  - `balanceDue` → `AlertCircle`
  - `totalShortage` → `AlertTriangle`
  - `tollPending` → `Landmark`

  All 6 names confirmed present in the installed `lucide-react@1.31.0` package.

- [ ] **Step 1: Read the current config and test file**

Read `src/lib/constants/dashboard.ts` and `src/lib/constants/dashboard.test.ts` in full before editing — confirm the existing shape of `DashboardTileConfig` and `DASHBOARD_STAT_TILES` matches what's described above (it should, per the codebase as of this plan's writing).

- [ ] **Step 2: Write the failing test**

Add to `src/lib/constants/dashboard.test.ts` (extend the existing `describe` block; keep existing tests intact):

```ts
import { Truck, Receipt, CheckCircle2, AlertCircle, AlertTriangle, Landmark } from "lucide-react";

it("assigns a lucide icon to every tile", () => {
  const expectedIcons = {
    totalShipments: Truck,
    totalBilled: Receipt,
    received: CheckCircle2,
    balanceDue: AlertCircle,
    totalShortage: AlertTriangle,
    tollPending: Landmark,
  };

  for (const tile of DASHBOARD_STAT_TILES) {
    expect(tile.icon).toBe(expectedIcons[tile.key]);
  }
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/lib/constants/dashboard.test.ts`
Expected: FAIL — `tile.icon` is `undefined`, or a TypeScript error if `icon` isn't yet on the type (either failure mode is acceptable evidence the step is needed).

- [ ] **Step 4: Update the config**

In `src/lib/constants/dashboard.ts`, replace the full file with:

```ts
import { Truck, Receipt, CheckCircle2, AlertCircle, AlertTriangle, Landmark, type LucideIcon } from "lucide-react";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import type { StatTileTone } from "@/components/dashboard/stat-tile";

export type DashboardTileConfig = {
  key: keyof DashboardStats;
  label: string;
  tone: StatTileTone;
  icon: LucideIcon;
};

export const DASHBOARD_STAT_TILES: DashboardTileConfig[] = [
  { key: "totalShipments", label: "Total Shipments", tone: "default", icon: Truck },
  { key: "totalBilled", label: "Total Billed", tone: "default", icon: Receipt },
  { key: "received", label: "Received", tone: "default", icon: CheckCircle2 },
  { key: "balanceDue", label: "Balance Due", tone: "warning", icon: AlertCircle },
  { key: "totalShortage", label: "Total Shortage", tone: "warning", icon: AlertTriangle },
  { key: "tollPending", label: "Toll Pending", tone: "warning", icon: Landmark },
];
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/lib/constants/dashboard.test.ts`
Expected: PASS, including all pre-existing tests in that file.

- [ ] **Step 6: Commit**

```bash
git add src/lib/constants/dashboard.ts src/lib/constants/dashboard.test.ts
git commit -m "feat: add icon to dashboard stat tile config"
```

---

### Task 2: Rewrite `StatTile` to the Hero Rail anatomy

**Files:**
- Modify: `src/components/dashboard/stat-tile.tsx`
- Test: `src/components/dashboard/stat-tile.test.tsx`

**Interfaces:**
- Consumes: `LucideIcon` type from `lucide-react`; `cn` helper from `@/lib/utils` (already used in the current file).
- Produces: `StatTile` component with props `{ icon: LucideIcon; label: string; value: string; tone?: StatTileTone }` (adds required `icon`, keeps everything else). `StatTileTone` export unchanged (`"default" | "warning"`). Rendered structure (top to bottom): full-width top accent bar, icon chip, monospace value, uppercase tracked label. No `Card`/`CardHeader`/`CardContent` wrapper — a plain `div` so the parent grid can apply hairline dividers between tiles without doubled borders.

- [ ] **Step 1: Read the current component and test file**

Read `src/components/dashboard/stat-tile.tsx` and `src/components/dashboard/stat-tile.test.tsx` in full.

- [ ] **Step 2: Write the failing tests**

Replace `src/components/dashboard/stat-tile.test.tsx` with:

```tsx
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Truck, AlertCircle } from "lucide-react";
import { StatTile } from "./stat-tile";

describe("StatTile", () => {
  it("renders the label and value", () => {
    render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(screen.getByText("Total Shipments")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });

  it("renders the given icon", () => {
    const { container } = render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(container.querySelector(".lucide-truck")).toBeInTheDocument();
  });

  it("applies warning tone styling when tone is 'warning'", () => {
    render(<StatTile icon={AlertCircle} label="Toll Pending" value="₹1,200" tone="warning" />);

    expect(screen.getByText("₹1,200")).toHaveClass("text-destructive");
  });

  it("defaults to default tone styling when tone is omitted", () => {
    render(<StatTile icon={Truck} label="Total Billed" value="₹5,000" />);

    expect(screen.getByText("₹5,000")).not.toHaveClass("text-destructive");
  });

  it("does not render any trend or delta text", () => {
    render(<StatTile icon={Truck} label="Total Shipments" value="42" />);

    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/vs last/i)).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/components/dashboard/stat-tile.test.tsx`
Expected: FAIL — `icon` prop doesn't exist on current `StatTile`, so this should fail to compile/render, and the `.lucide-truck` query will find nothing.

- [ ] **Step 4: Rewrite the component**

Replace `src/components/dashboard/stat-tile.tsx` with:

```tsx
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type StatTileTone = "default" | "warning";

type StatTileProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  tone?: StatTileTone;
};

export function StatTile({ icon: Icon, label, value, tone = "default" }: StatTileProps) {
  const isWarning = tone === "warning";

  return (
    <div className="relative bg-card px-5 pt-5 pb-4.5">
      <div
        className={cn(
          "absolute inset-x-0 top-0 h-[2.5px]",
          isWarning ? "bg-destructive" : "bg-primary",
        )}
      />
      <span
        className={cn(
          "mb-3.5 flex size-[30px] items-center justify-center rounded-md",
          isWarning ? "bg-destructive/18 text-destructive" : "bg-primary/18 text-primary",
        )}
      >
        <Icon className="size-4" />
      </span>
      <p
        className={cn(
          "mb-2 font-mono text-[30px] leading-none font-extrabold tracking-tight",
          isWarning && "text-destructive",
        )}
      >
        {value}
      </p>
      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{label}</p>
    </div>
  );
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/components/dashboard/stat-tile.test.tsx`
Expected: PASS, all 5 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard/stat-tile.tsx src/components/dashboard/stat-tile.test.tsx
git commit -m "feat: redesign StatTile with icon chip and accent bar"
```

---

### Task 3: Join tiles into the bordered, divided Hero Rail grid

**Files:**
- Modify: `src/components/dashboard/dashboard-stat-tiles.tsx`
- Test: `src/components/dashboard/dashboard-stat-tiles.test.tsx`

**Interfaces:**
- Consumes: `StatTile` from Task 2 (now requires `icon`); `DASHBOARD_STAT_TILES` from Task 1 (now carries `icon` per entry); `DashboardStats` type from `@/lib/dashboard/compute-dashboard-stats` (unchanged).
- Produces: `DashboardStatTiles({ stats: DashboardStats })` — same props as today, same 6 tiles rendered, now inside one bordered container with hairline dividers between cells instead of a gapped card grid.

- [ ] **Step 1: Read the current component and test file**

Read `src/components/dashboard/dashboard-stat-tiles.tsx` and `src/components/dashboard/dashboard-stat-tiles.test.tsx` in full.

- [ ] **Step 2: Write the failing test**

Add to `src/components/dashboard/dashboard-stat-tiles.test.tsx` (extend the existing `describe` block; keep the existing 3 tests intact):

```tsx
it("does not render any trend or delta text across all tiles", () => {
  render(<DashboardStatTiles stats={stats} />);

  expect(screen.queryByText(/vs last/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/% of/i)).not.toBeInTheDocument();
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npx vitest run src/components/dashboard/dashboard-stat-tiles.test.tsx`
Expected: FAIL only if `StatTile`'s missing `icon` prop causes a render error under the current (pre-Task-2-merge) component — if Tasks 1-2 are already committed in sequence, this specific test should actually PASS since no trend text exists yet. Run it anyway to confirm no regression; treat this step as a checkpoint, not a strict red/green gate, since Task 3 doesn't introduce trend text — it only changes layout.

- [ ] **Step 4: Update the grid layout**

Replace `src/components/dashboard/dashboard-stat-tiles.tsx` with:

```tsx
import { DASHBOARD_STAT_TILES } from "@/lib/constants/dashboard";
import { formatCurrency } from "@/lib/format-currency";
import { StatTile } from "./stat-tile";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";

const NON_CURRENCY_STAT_KEYS: Array<keyof DashboardStats> = ["totalShipments"];

function formatTileValue(key: keyof DashboardStats, value: number): string {
  return NON_CURRENCY_STAT_KEYS.includes(key) ? String(value) : formatCurrency(value);
}

type DashboardStatTilesProps = {
  stats: DashboardStats;
};

export function DashboardStatTiles({ stats }: DashboardStatTilesProps) {
  return (
    <div className="grid grid-cols-1 divide-y divide-border-strong border border-border-strong sm:grid-cols-2 sm:divide-x xl:grid-cols-3">
      {DASHBOARD_STAT_TILES.map((tile) => (
        <StatTile
          key={tile.key}
          icon={tile.icon}
          label={tile.label}
          value={formatTileValue(tile.key, stats[tile.key])}
          tone={tile.tone}
        />
      ))}
    </div>
  );
}
```

`divide-y`/`divide-x` (Tailwind's built-in divider utilities) draw the hairline dividers between cells and correctly no-op at the outer edges, so no `:nth-child` bookkeeping is needed across the 3 responsive breakpoints (1/2/3 columns).

- [ ] **Step 5: Run test to verify it passes**

Run: `npx vitest run src/components/dashboard/dashboard-stat-tiles.test.tsx`
Expected: PASS, all 4 tests (3 existing + 1 new).

- [ ] **Step 6: Commit**

```bash
git add src/components/dashboard/dashboard-stat-tiles.tsx src/components/dashboard/dashboard-stat-tiles.test.tsx
git commit -m "feat: join dashboard stat tiles into bordered hero rail grid"
```

---

### Task 4: Full verification pass

**Files:** none (verification only).

**Interfaces:** none — this task runs the full suite and a manual browser check, no new code.

- [ ] **Step 1: Run the full test suite**

Run: `npm test` (or the project's existing full-suite command, matching what prior phases used — e.g. `npx vitest run`)
Expected: PASS, no failing or skipped tests, no decrease in total test count from before this plan started (should be existing count + 1 icon-config test + 2 new `StatTile` tests + 1 new `DashboardStatTiles` test = existing count + 4).

- [ ] **Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: clean, no new errors. The pre-existing unrelated `use-entry-form.ts` lint error (noted in prior phases) is not a `tsc` error and is out of scope here.

- [ ] **Step 3: Run lint**

Run: `npm run lint`
Expected: no new lint errors introduced by this change (the pre-existing `use-entry-form.ts` `react-hooks/set-state-in-effect` error may still appear and is unrelated/out of scope).

- [ ] **Step 4: Manual browser verification**

Start the dev server (`npm run dev`), sign in, navigate to `/dashboard`, and confirm:
- All 6 tiles render in the joined bordered layout with hairline dividers, no double borders.
- Icon, accent bar, and value/label appear per tile as specified (Truck/Receipt/CheckCircle2/AlertCircle/AlertTriangle/Landmark).
- Balance Due, Total Shortage, and Toll Pending render in the warning (red accent bar + red value) tone; the other 3 render in the default (green accent bar) tone.
- No trend badges, percentages, or sublines appear anywhere on any tile.
- Resize the browser through the `sm` and `xl` breakpoints and confirm the grid collapses to 1 → 2 → 3 columns cleanly with dividers still correct (no orphaned border on the last column/row).
- Check both light and dark mode (if the app's theme toggle is reachable) for contrast/legibility of the accent bar and icon chip in both.

- [ ] **Step 5: Commit (only if manual verification required a fix)**

If Step 4 surfaces any issue, fix it, re-run Steps 1-4, then:

```bash
git add -A
git commit -m "fix: address dashboard hero rail verification findings"
```

If no issues were found, skip this step — nothing to commit.

---

## Self-Review Notes

- **Spec coverage:** layout (joined panel, dividers) → Task 3; per-tile anatomy (accent bar, icon chip, mono value, uppercase label) → Task 2; icon mapping table → Task 1; tone rule preserved → Tasks 1-2 (no new tone values, same 3 warning tiles); "no trend/subline" constraint → explicit negative tests in Tasks 2 and 3; no data-layer changes → confirmed, no task touches `compute-dashboard-stats.ts`, `get-active-shipments-for-dashboard.ts`, or `dashboard/page.tsx`.
- **Icon names verified against the installed `lucide-react@1.31.0`** by direct `require()` check during planning — `Truck`, `Receipt`, `CheckCircle2`, `AlertCircle`, `AlertTriangle`, `Landmark` all resolve to real exports, so Task 1 has no placeholder icon names.
- **Icon test convention verified** against the installed lucide-react's rendered output (`class="lucide lucide-truck ..."`), not invented — used in Task 2's icon-presence test.
- **Type consistency:** `DashboardTileConfig.icon: LucideIcon` (Task 1) flows unchanged into `StatTile`'s `icon: LucideIcon` prop (Task 2) and is passed through as `tile.icon` in `DashboardStatTiles` (Task 3) — no signature drift across tasks.
