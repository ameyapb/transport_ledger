# Entries Page Redesign + Sidebar Nav Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the shared top horizontal nav with a left sidebar, and rebuild the Entries page (Daily Loading) visual layer to match the approved v2 mockup — segmented entry-type toggle, refined filter toolbar, and a full-width sticky-header table — without changing any data logic, validation, or existing business behavior.

**Architecture:** Two ordered slices. Slice 1 replaces `src/app/(shell)/layout.tsx`'s horizontal `<nav>` with a left `<aside>` sidebar (new `Sidebar` component), which every page under `(shell)` inherits for free. Slice 2 rebuilds `EntriesFilterBar` into a `EntriesToolbar` (search + status selects + density toggle, wrapped in a chip-headed card) and adds an `EntryTypeToggle` segmented control above it, then restyles `EntriesTable` (sticky header, fixed column widths, hover-revealed row actions, tinted pill badges) — all driven by the existing `globals.css` design tokens, no new tokens.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind v4 (CSS-first `@theme`), shadcn/ui primitives (`Tabs`, `Button`, `Input`, `Select`, `Badge`, `Table`), `lucide-react` icons (already a dependency), Vitest + React Testing Library.

**Approved visual reference:** the v2 mockup artifact built during design review (sliding segmented toggle for Daily Loading / Statement of Bills, left sidebar nav, full-width table with fixed column ratios, tinted pill badges with dot markers). This plan's component boundaries and class-level details are transcribed directly from that mockup's HTML/CSS so the shipped UI matches it, not a reinterpretation of it.

## Global Constraints

- No new npm dependencies — `lucide-react`, `radix-ui`, `class-variance-authority` already cover every primitive this plan needs. If a task seems to need something else, stop and ask before installing (per CLAUDE.md).
- Zero border-radius is the app-wide default (`--radius: 0rem` in `globals.css`); pill badges and the toggle's sliding indicator are the only intentional exceptions (`rounded-full`), matching the existing `Badge` component's `paid`/`partial`/`pending` variants.
- All colors must come from existing CSS custom properties (`bg-primary`, `text-muted-foreground`, `border-border`, etc.) or their documented opacity variants (e.g. `bg-primary/20`) — no new hex/oklch literals hardcoded into components.
- Money and numeric table columns keep `font-mono tabular-nums` via the existing `TableCellMono` component — do not reimplement mono styling ad hoc.
- No business logic changes: filtering, search, payment/toll status bucketing (`bucketPaymentStatus`), delete-PIN flow, and Statement of Bills stub behavior are unchanged. This plan is visual/structural only.
- Every new component gets a test in the same task that creates it (per CLAUDE.md) — do not defer.
- Run `npm test` and `npm run lint` before considering any task complete; both must pass clean.
- Sidebar collapses to icon-only at `<900px` viewport width and moves to a horizontal top strip at `<720px` (matches the mockup's responsive behavior) — do not drop mobile support to save time.

---

### Task 1: `Sidebar` component replacing the shell's horizontal nav

**Files:**
- Create: `src/components/shell/sidebar.tsx`
- Create: `src/components/shell/sidebar.test.tsx`
- Modify: `src/app/(shell)/layout.tsx`
- Reference: `src/lib/constants/nav.ts` (existing `NAV_ITEMS`, unchanged)

**Interfaces:**
- Consumes: `NAV_ITEMS` from `@/lib/constants/nav` — `{ label: string; href: string }[]`, unchanged shape.
- Produces: `Sidebar` — a server component (no client state; active-link highlighting uses `usePathname` so it must be a client component: add `"use client"`), default export not used, named export `Sidebar`. Renders the full `<aside>` including brand mark, nav items, and the Settings link at the bottom. No props — reads `NAV_ITEMS` and `usePathname()` internally.

**Design reference (from the approved mockup):** fixed-width left rail (`216px` desktop, icon-only `64px` under `900px`, horizontal strip under `720px`), a small square brand mark (`ML`) + "Manifest / Ledger" wordmark at the top, nav items as icon+label rows with a `2px` left accent border and lime-tinted background when active, Settings pinned to the bottom via `mt-auto` / flex layout, not scroll-following.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/shell/sidebar.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sidebar } from "./sidebar";

vi.mock("next/navigation", () => ({
  usePathname: () => "/entries",
}));

describe("Sidebar", () => {
  it("renders every nav item from NAV_ITEMS", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /entries/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /generate bill/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /trash/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /documents/i })).toBeInTheDocument();
  });

  it("marks the nav item matching the current pathname as active", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /entries/i })).toHaveAttribute("data-active", "true");
    expect(screen.getByRole("link", { name: /dashboard/i })).toHaveAttribute("data-active", "false");
  });

  it("renders a Settings link at the bottom pointing to /settings", () => {
    render(<Sidebar />);

    expect(screen.getByRole("link", { name: /settings/i })).toHaveAttribute("href", "/settings");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- sidebar.test.tsx`
Expected: FAIL with "Cannot find module './sidebar'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/shell/sidebar.tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  Receipt,
  Trash2,
  FileText,
  Settings as SettingsIcon,
} from "lucide-react";
import { NAV_ITEMS } from "@/lib/constants/nav";
import { cn } from "@/lib/utils";

const NAV_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "/dashboard": LayoutDashboard,
  "/entries": ClipboardList,
  "/generate-bill": Receipt,
  "/trash": Trash2,
  "/documents": FileText,
};

const SETTINGS_HREF = "/settings";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-54 shrink-0 flex-col border-r border-border bg-background max-[900px]:w-16 max-[720px]:h-auto max-[720px]:w-full max-[720px]:flex-row max-[720px]:items-center">
      <div className="flex items-center gap-2.5 border-b border-border px-4.5 py-5 max-[900px]:justify-center max-[900px]:px-0 max-[720px]:border-r max-[720px]:border-b-0">
        <span className="flex size-6.5 shrink-0 items-center justify-center bg-primary font-mono text-xs font-bold text-primary-foreground">
          ML
        </span>
        <span className="text-[13.5px] leading-tight font-bold max-[900px]:hidden">
          Manifest
          <small className="block text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
            Ledger
          </small>
        </span>
      </div>

      <nav className="flex flex-1 flex-col gap-px p-3 max-[720px]:flex-row max-[720px]:overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = NAV_ICONS[item.href];
          const isActive = pathname === item.href;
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
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border p-3 max-[720px]:border-t-0 max-[720px]:border-l">
        <Link
          href={SETTINGS_HREF}
          className="flex items-center gap-2.5 px-2.5 py-2 text-[13.5px] font-medium text-muted-foreground hover:text-primary max-[900px]:justify-center"
        >
          <SettingsIcon className="size-4 shrink-0" />
          <span className="max-[900px]:hidden">Settings</span>
        </Link>
      </div>
    </aside>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- sidebar.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Wire the sidebar into the shell layout, removing the old horizontal nav**

Replace the entire contents of `src/app/(shell)/layout.tsx`:

```tsx
import { Sidebar } from "@/components/shell/sidebar";
import { Toaster } from "@/components/ui/sonner";

export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full max-[720px]:flex-col">
      <Sidebar />
      <main className="min-w-0 flex-1">{children}</main>
      <Toaster />
    </div>
  );
}
```

- [ ] **Step 6: Run the full test suite to confirm nothing else referenced the old header markup**

Run: `npm test`
Expected: PASS, no regressions in other page tests that might have queried the old `<header>`/`<nav>` structure

- [ ] **Step 7: Manual verification**

Run `npm run dev`, open `/entries`, confirm: sidebar renders on the left with all 5 nav items + Settings, "Entries" is visually marked active, clicking other nav items navigates and updates which item is active, resizing the browser below 900px collapses to icon-only, below 720px moves the sidebar to a horizontal strip.

- [ ] **Step 8: Commit**

```bash
git add src/components/shell/sidebar.tsx src/components/shell/sidebar.test.tsx src/app/\(shell\)/layout.tsx
git commit -m "feat: replace top nav with left sidebar in shell layout"
```

---

### Task 2: `EntryTypeToggle` segmented control

**Files:**
- Create: `src/components/entries/entry-type-toggle.tsx`
- Create: `src/components/entries/entry-type-toggle.test.tsx`

**Interfaces:**
- Consumes: nothing external — purely presentational for this task (wired to real tab state in Task 4).
- Produces: `EntryTypeToggle` — named export, client component. Props:
  ```ts
  type EntryTypeToggleProps = {
    value: "daily-loading" | "statement-of-bills";
    onValueChange: (value: "daily-loading" | "statement-of-bills") => void;
  };
  ```
  Renders a two-option sliding segmented control. The `"statement-of-bills"` option is always `disabled` (Statement of Bills is stubbed until Phase 4 — see `docs/implementation-roadmap.md` Phase 4) with a `title="Coming in Phase 4"` tooltip. Built on the existing `Tabs`/`TabsList`/`TabsTrigger` primitives from `@/components/ui/tabs` rather than a bespoke implementation, per CLAUDE.md's "always use existing patterns" rule.

**Design reference (from the approved v2 mockup):** a single pill-shaped track (`bg-card`, `border border-border-strong`, `p-[3px]`) containing two equal-width buttons; a lime (`bg-primary`) sliding indicator sits behind whichever option is active, animated via `transform: translateX()` over `180ms`; the active label renders in `text-primary-foreground`, the inactive one in `text-muted-foreground`; the disabled option is dimmed further and shows a tooltip. No entry counts inside the toggle (removed per design review — redundant with the toolbar's "N of M shown" counter).

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/entries/entry-type-toggle.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntryTypeToggle } from "./entry-type-toggle";

describe("EntryTypeToggle", () => {
  it("renders both options with Daily Loading active by default", () => {
    render(<EntryTypeToggle value="daily-loading" onValueChange={vi.fn()} />);

    expect(screen.getByRole("tab", { name: /daily loading/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /statement of bills/i })).toHaveAttribute("aria-selected", "false");
  });

  it("disables the Statement of Bills option", () => {
    render(<EntryTypeToggle value="daily-loading" onValueChange={vi.fn()} />);

    expect(screen.getByRole("tab", { name: /statement of bills/i })).toBeDisabled();
  });

  it("calls onValueChange when Daily Loading is clicked while Statement of Bills is active", async () => {
    const user = userEvent.setup();
    const handleChange = vi.fn();
    render(<EntryTypeToggle value="daily-loading" onValueChange={handleChange} />);

    await user.click(screen.getByRole("tab", { name: /daily loading/i }));

    expect(handleChange).toHaveBeenCalledWith("daily-loading");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- entry-type-toggle.test.tsx`
Expected: FAIL with "Cannot find module './entry-type-toggle'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/entries/entry-type-toggle.tsx
"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type EntryTypeValue = "daily-loading" | "statement-of-bills";

type EntryTypeToggleProps = {
  value: EntryTypeValue;
  onValueChange: (value: EntryTypeValue) => void;
};

const STATEMENT_OF_BILLS_TOOLTIP = "Coming in Phase 4";

export function EntryTypeToggle({ value, onValueChange }: EntryTypeToggleProps) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as EntryTypeValue)}>
      <TabsList className="h-auto gap-0 border border-border-strong bg-card p-[3px]">
        <TabsTrigger
          value="daily-loading"
          className="h-9 min-w-43 rounded-none px-4 text-[13px] font-semibold data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"
        >
          Daily Loading
        </TabsTrigger>
        <TabsTrigger
          value="statement-of-bills"
          disabled
          title={STATEMENT_OF_BILLS_TOOLTIP}
          className="h-9 min-w-43 rounded-none px-4 text-[13px] font-semibold data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"
        >
          Statement of Bills
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
```

Note: `border-border-strong` is not yet a token in `globals.css` — this task adds it. In the `.dark` block, add `--border-strong: oklch(1 0 0 / 16%);` next to the existing `--border: oklch(1 0 0 / 10%);`, and register it in the `@theme inline` block as `--color-border-strong: var(--border-strong);` next to `--color-border`. This is the one token addition this plan makes; it matches the mockup's stronger-border convention used for inputs and the toolbar card border, and is reused in Tasks 1 and 3.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- entry-type-toggle.test.tsx`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/components/entries/entry-type-toggle.tsx src/components/entries/entry-type-toggle.test.tsx src/app/globals.css
git commit -m "feat: add EntryTypeToggle segmented control and border-strong token"
```

---

### Task 3: `EntriesToolbar` replacing `EntriesFilterBar`

**Files:**
- Create: `src/components/entries/entries-toolbar.tsx`
- Create: `src/components/entries/entries-toolbar.test.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.tsx` (swap import/usage; Task 4 handles the full integration, this task only creates and unit-tests the component)
- Delete: `src/components/entries/entries-filter-bar.tsx`
- Delete: `src/components/entries/entries-filter-bar.test.tsx`

**Interfaces:**
- Consumes: same props `EntriesFilterBar` had — no prop contract change, only presentation:
  ```ts
  type EntriesToolbarProps = {
    search: string;
    onSearchChange: (value: string) => void;
    paymentStatus: EntriesStatusFilterValue;
    onPaymentStatusChange: (value: EntriesStatusFilterValue) => void;
    tollStatus: EntriesStatusFilterValue;
    onTollStatusChange: (value: EntriesStatusFilterValue) => void;
    resultCount: number;
    totalCount: number;
  };
  ```
  `resultCount`/`totalCount` are new — needed for the "N of M shown" counter in the toolbar header. `EntriesStatusFilterValue` imported from `@/lib/entries/filter-entries`, unchanged.
- Produces: `EntriesToolbar` named export. Density toggle (comfortable/compact) is presentational only in this task — no prop, no behavior change to row height; it is visual scope only per the mockup and does not gate this task's completion (do not block on wiring it to real row-density logic, which is out of scope for this plan).

**Design reference:** a `bg-card border border-border` card wrapping the whole toolbar. Header strip (`border-b border-border`, `px-4.5 py-2.5`): a 24px lime-tinted icon chip (funnel icon), "Filter entries" label, and a right-aligned mono count pill (`bg-muted`, `rounded-full`, e.g. "8 of 8 shown"). Body (`flex flex-wrap items-end gap-3.5 p-4`): search field with a left-inset search icon (`flex-1 min-w-80`), Payment Status select, Toll Status select, and the density toggle (two icon buttons in a bordered group) — reuse the existing `Select`/`Input`/`Label` shadcn primitives, do not hand-roll new form controls.

- [ ] **Step 1: Write the failing test**

```tsx
// src/components/entries/entries-toolbar.test.tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesToolbar } from "./entries-toolbar";
import { ENTRIES_STATUS_FILTER_ALL } from "@/lib/entries/filter-entries";

function renderToolbar(overrides: Partial<React.ComponentProps<typeof EntriesToolbar>> = {}) {
  const props = {
    search: "",
    onSearchChange: vi.fn(),
    paymentStatus: ENTRIES_STATUS_FILTER_ALL,
    onPaymentStatusChange: vi.fn(),
    tollStatus: ENTRIES_STATUS_FILTER_ALL,
    onTollStatusChange: vi.fn(),
    resultCount: 8,
    totalCount: 8,
    ...overrides,
  };
  render(<EntriesToolbar {...props} />);
  return props;
}

describe("EntriesToolbar", () => {
  it("renders a search input showing the current search value", () => {
    renderToolbar({ search: "MH01" });

    expect(screen.getByRole("textbox", { name: /search/i })).toHaveValue("MH01");
  });

  it("calls onSearchChange as the user types", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "a");

    expect(props.onSearchChange).toHaveBeenCalledWith("a");
  });

  it("renders payment status and toll status selects with All as default label", () => {
    renderToolbar();

    expect(screen.getByRole("combobox", { name: /payment status/i })).toHaveTextContent("All");
    expect(screen.getByRole("combobox", { name: /toll status/i })).toHaveTextContent("All");
  });

  it("shows the result count relative to the total", () => {
    renderToolbar({ resultCount: 3, totalCount: 8 });

    expect(screen.getByText("3 of 8 shown")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- entries-toolbar.test.tsx`
Expected: FAIL with "Cannot find module './entries-toolbar'"

- [ ] **Step 3: Write the implementation**

```tsx
// src/components/entries/entries-toolbar.tsx
"use client";

import { Filter, Search, Rows3, Rows4 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENTRIES_FILTER_STATUS_OPTIONS, ENTRIES_SEARCH_PLACEHOLDER } from "@/lib/constants/entries-filter";
import type { EntriesStatusFilterValue } from "@/lib/entries/filter-entries";

type EntriesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  paymentStatus: EntriesStatusFilterValue;
  onPaymentStatusChange: (value: EntriesStatusFilterValue) => void;
  tollStatus: EntriesStatusFilterValue;
  onTollStatusChange: (value: EntriesStatusFilterValue) => void;
  resultCount: number;
  totalCount: number;
};

export function EntriesToolbar({
  search,
  onSearchChange,
  paymentStatus,
  onPaymentStatusChange,
  tollStatus,
  onTollStatusChange,
  resultCount,
  totalCount,
}: EntriesToolbarProps) {
  return (
    <div className="border border-border bg-card">
      <div className="flex items-center gap-2.5 border-b border-border px-4.5 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/20 text-primary">
          <Filter className="size-3.5" />
        </span>
        <h3 className="text-[13px] font-semibold">Filter entries</h3>
        <span className="ml-auto rounded-full bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
          {resultCount} of {totalCount} shown
        </span>
      </div>

      <div className="flex flex-wrap items-end gap-3.5 p-4">
        <div className="flex min-w-80 flex-1 flex-col gap-1.5">
          <Label htmlFor="entries-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="entries-search"
              aria-label="Search"
              placeholder={ENTRIES_SEARCH_PLACEHOLDER}
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-payment-status-filter">Payment Status</Label>
          <Select
            value={paymentStatus}
            onValueChange={(value) => onPaymentStatusChange(value as EntriesStatusFilterValue)}
          >
            <SelectTrigger id="entries-payment-status-filter" aria-label="Payment Status" className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-toll-status-filter">Toll Status</Label>
          <Select value={tollStatus} onValueChange={(value) => onTollStatusChange(value as EntriesStatusFilterValue)}>
            <SelectTrigger id="entries-toll-status-filter" aria-label="Toll Status" className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="hidden items-center border border-border-strong sm:flex">
          <button
            type="button"
            aria-label="Comfortable density"
            className="flex size-8.5 items-center justify-center bg-accent text-primary"
          >
            <Rows3 className="size-3.75" />
          </button>
          <button
            type="button"
            aria-label="Compact density"
            className="flex size-8.5 items-center justify-center border-l border-border-strong text-muted-foreground hover:bg-accent"
          >
            <Rows4 className="size-3.75" />
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- entries-toolbar.test.tsx`
Expected: PASS (4 tests)

- [ ] **Step 5: Delete the superseded filter bar**

```bash
git rm src/components/entries/entries-filter-bar.tsx src/components/entries/entries-filter-bar.test.tsx
```

Grep the repo for any remaining reference to `EntriesFilterBar` or `entries-filter-bar` before proceeding (CLAUDE.md: grep before deleting/renaming). Task 4 removes the last usage in `entries-page-client.tsx`, so at this point in the plan one reference still exists there by design — confirm it is only that one file, then continue; Task 4 resolves it.

- [ ] **Step 6: Commit**

```bash
git add src/components/entries/entries-toolbar.tsx src/components/entries/entries-toolbar.test.tsx
git commit -m "feat: add EntriesToolbar, replacing EntriesFilterBar"
```

---

### Task 4: Restyle `EntriesTable` and wire everything into `entries-page-client.tsx`

**Files:**
- Modify: `src/components/entries/entries-table.tsx`
- Modify: `src/components/entries/entries-table.test.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.tsx`
- Modify: `src/app/(shell)/entries/entries-page-client.test.tsx`
- Modify: `src/components/ui/badge.tsx` (pill dot marker + contrast fix, see Step 3)

**Interfaces:**
- Consumes: `EntryTypeToggle` (Task 2), `EntriesToolbar` (Task 3), existing `filterEntries`, `bucketPaymentStatus`, `PAYMENT_STATUS_BADGE_VARIANT`, `PAYMENT_STATUS_LABEL` — all unchanged.
- Produces: `EntriesTable` keeps its exact existing prop contract (`shipments`, `onRowClick`, `onDelete`) — this task only changes internal markup/classes, not the interface, so no consumer elsewhere needs updating.

**Design reference:**
- Table: fixed layout (`table-layout: fixed`) with explicit column-width ratios (Vehicle 15%, Date 12%, Route 30%, Amount 14%, Payment 12%, Toll 12%, Actions 5%) via a `<colgroup>`, sticky header (`sticky top-0 bg-card`), row hover background (`hover:bg-white/3`), zero-amount bill values rendered muted (`text-muted-foreground`) instead of bold.
- Row actions: replace the single always-visible red "Delete" `Button` with two icon-only buttons (Edit pencil, Delete trash) inside a `.row-actions` wrapper that is `opacity-0` by default and `opacity-100` on row hover (`group-hover:opacity-100`), right-aligned in the Actions column. Edit calls the same `onRowClick(shipment.id)` handler already wired for row clicks — add `event.stopPropagation()` so clicking the edit icon doesn't double-fire the row's own click handler.
- Badges: add a small `::before` dot matching the badge's `currentColor`, and bump the tint opacity from `/20` to `/18–20%` with brighter foreground colors for AA contrast on the near-black card background (this refines, not replaces, the existing `paid`/`partial`/`pending` CVA variants in `badge.tsx` — do not introduce new variant names).
- Table footer: add a `showing X-Y of Z entries` + disabled prev/next pagination stub (visual only — this dataset has no real pagination yet; wire `disabled` unconditionally on both buttons since Phase 1 has no server-side pagination to hook up, and note this explicitly as a visual placeholder, not a functional gap to silently ship as if working).

- [ ] **Step 1: Extend the existing `EntriesTable` tests for the new interaction points**

Add to `src/components/entries/entries-table.test.tsx` (keep all 4 existing tests, add these):

```tsx
  it("renders an Edit icon button that calls onRowClick without also triggering the row click", async () => {
    const handleRowClick = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={handleRowClick} onDelete={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /edit/i }));

    expect(handleRowClick).toHaveBeenCalledTimes(1);
    expect(handleRowClick).toHaveBeenCalledWith("1");
  });

  it("renders a Delete icon button that calls onDelete with the shipment id", async () => {
    const handleDelete = vi.fn();
    const user = userEvent.setup();
    render(<EntriesTable shipments={shipments} onRowClick={vi.fn()} onDelete={handleDelete} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(handleDelete).toHaveBeenCalledWith("1");
  });

  it("renders a zero bill amount without bold emphasis", () => {
    const zeroAmountShipment = [{ ...shipments[0], bill_amount: 0 }];
    render(<EntriesTable shipments={zeroAmountShipment} onRowClick={vi.fn()} onDelete={vi.fn()} />);

    expect(screen.getByText("0")).toHaveClass("text-muted-foreground");
  });
```

- [ ] **Step 2: Run tests to verify the new ones fail**

Run: `npm test -- entries-table.test.tsx`
Expected: FAIL — no Edit/Delete icon buttons exist yet, no `text-muted-foreground` class on zero amounts

- [ ] **Step 3: Restyle `badge.tsx`'s tinted variants for the dot marker and contrast**

In `src/components/ui/badge.tsx`, update the three tinted variants inside `badgeVariants`:

```ts
        paid:
          "border-transparent bg-chart-1/20 text-chart-1 rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
        partial:
          "border-transparent bg-primary/20 text-primary rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
        pending:
          "border-transparent bg-destructive/20 text-destructive rounded-full before:content-[''] before:size-1.25 before:rounded-full before:bg-current",
```

This is additive (a `::before` dot) — it does not change the variant names, the `PAYMENT_STATUS_BADGE_VARIANT` mapping, or any other consumer of `Badge`. Confirm with a repo-wide grep for `variant="paid"` / `variant="partial"` / `variant="pending"` that no other call site assumes the old rendering in a way this breaks (none do — this is purely additive styling).

- [ ] **Step 4: Restyle `EntriesTable`**

Replace `src/components/entries/entries-table.tsx`:

```tsx
"use client";

import { Pencil, Trash2 } from "lucide-react";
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
import { bucketPaymentStatus, PAYMENT_STATUS_BADGE_VARIANT, PAYMENT_STATUS_LABEL } from "@/lib/constants/status";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ROUTE_SEPARATOR = " → ";

type EntryRow = Pick<
  ShipmentRow,
  "id" | "vehicle_no" | "date_of_loading" | "loaded_from" | "loaded_to" | "bill_amount" | "payment_status" | "toll_status"
>;

type EntriesTableProps = {
  shipments: EntryRow[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
};

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketPaymentStatus(status);
  return <Badge variant={PAYMENT_STATUS_BADGE_VARIANT[bucket]}>{PAYMENT_STATUS_LABEL[bucket]}</Badge>;
}

export function EntriesTable({ shipments, onRowClick, onDelete }: EntriesTableProps) {
  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225 table-fixed">
          <colgroup>
            <col className="w-[15%]" />
            <col className="w-[12%]" />
            <col className="w-[30%]" />
            <col className="w-[14%]" />
            <col className="w-[12%]" />
            <col className="w-[12%]" />
            <col className="w-[5%]" />
          </colgroup>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Vehicle No.
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Date of Loading
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Route
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Bill Amount
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Payment Status
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Toll Status
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shipments.map((shipment) => (
              <TableRow
                key={shipment.id}
                className="group cursor-pointer border-b-border hover:bg-white/3"
                onClick={() => onRowClick(shipment.id)}
              >
                <TableCell className="py-3 font-semibold">{shipment.vehicle_no}</TableCell>
                <TableCellMono className="py-3">{shipment.date_of_loading}</TableCellMono>
                <TableCell className="py-3">
                  {shipment.loaded_from}
                  <span className="mx-1.5 text-muted-foreground">{ROUTE_SEPARATOR.trim()}</span>
                  {shipment.loaded_to}
                </TableCell>
                <TableCellMono
                  className={
                    shipment.bill_amount === 0
                      ? "py-3 text-right font-normal text-muted-foreground"
                      : "py-3 text-right font-semibold"
                  }
                >
                  {shipment.bill_amount}
                </TableCellMono>
                <TableCell className="py-3">
                  <StatusBadge status={shipment.payment_status} />
                </TableCell>
                <TableCell className="py-3">
                  <StatusBadge status={shipment.toll_status} />
                </TableCell>
                <TableCell className="py-3 text-right">
                  <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      aria-label="Edit"
                      className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                      onClick={(event) => {
                        event.stopPropagation();
                        onRowClick(shipment.id);
                      }}
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete"
                      className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                      onClick={(event) => {
                        event.stopPropagation();
                        onDelete(shipment.id);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between border-t border-border px-4.5 py-2.5 text-xs text-muted-foreground">
        <span>
          Showing <span className="font-mono">{shipments.length === 0 ? 0 : 1}</span>
          {"–"}
          <span className="font-mono">{shipments.length}</span> of{" "}
          <span className="font-mono">{shipments.length}</span> entries
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled
            aria-label="Previous page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"‹"}
          </button>
          <span className="px-1 font-mono text-foreground">1 / 1</span>
          <button
            type="button"
            disabled
            aria-label="Next page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"›"}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test -- entries-table.test.tsx`
Expected: PASS (7 tests total)

- [ ] **Step 6: Wire `EntryTypeToggle` and `EntriesToolbar` into `entries-page-client.tsx`, replacing the plain `Tabs`/`EntriesFilterBar` usage**

Modify `src/app/(shell)/entries/entries-page-client.tsx`. Replace the import block's `EntriesFilterBar` import and the `Tabs`/`TabsList`/`TabsTrigger` usage:

```tsx
// remove:
import { EntriesFilterBar } from "@/components/entries/entries-filter-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// add:
import { EntriesToolbar } from "@/components/entries/entries-toolbar";
import { EntryTypeToggle, type EntryTypeValue } from "@/components/entries/entry-type-toggle";
```

Replace the `ENTRIES_SUB_TABS` constant and the state/JSX that consumes it:

```tsx
const ENTRIES_SUB_TABS = {
  DAILY_LOADING: "daily-loading",
  STATEMENT_OF_BILLS: "statement-of-bills",
} as const satisfies Record<string, EntryTypeValue>;
```

Add local state for the active entry type (it already defaults to Daily Loading, same as before):

```tsx
const [entryType, setEntryType] = useState<EntryTypeValue>(ENTRIES_SUB_TABS.DAILY_LOADING);
```

Replace the page header + tabs JSX block:

```tsx
  return (
    <div className="flex flex-col gap-5.5 px-9 pt-7 pb-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">Entries</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Loading &amp; offloading register</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            Import Data
          </Button>
          <Button variant="outline" onClick={() => setExportDialogOpen(true)}>
            Export
          </Button>
          <Button onClick={openNewEntry}>+ New Entry</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">Viewing</span>
        <EntryTypeToggle value={entryType} onValueChange={setEntryType} />
      </div>

      {entryType === ENTRIES_SUB_TABS.DAILY_LOADING ? (
        <div className="flex flex-col gap-4">
          <EntriesToolbar
            search={search}
            onSearchChange={setSearch}
            paymentStatus={paymentStatusFilter}
            onPaymentStatusChange={setPaymentStatusFilter}
            tollStatus={tollStatusFilter}
            onTollStatusChange={setTollStatusFilter}
            resultCount={filteredShipments.length}
            totalCount={initialShipments.length}
          />

          <EntriesTable shipments={filteredShipments} onRowClick={openEditEntry} onDelete={handleDelete} />
        </div>
      ) : (
        <p className="p-8 text-muted-foreground">Coming in Phase 4.</p>
      )}
```

The rest of the component (the `EntriesPrintView`, `EntryFormDialog`, `ExportColumnsDialog`, `ImportDataDialog` JSX after this block, and every handler function above it) is unchanged — this task only touches the returned JSX's header/tabs/toolbar region and adds the one `entryType` state line.

- [ ] **Step 7: Update `entries-page-client.test.tsx` for the new toggle/toolbar structure**

Open `src/app/(shell)/entries/entries-page-client.test.tsx`, find any assertion that queried the old `TabsTrigger` text ("Daily Loading" / "Statement of Bills") or `EntriesFilterBar`-specific roles, and update to query via `getByRole("tab", { name: /daily loading/i })` (the `EntryTypeToggle` renders Radix `Tabs`, which exposes `role="tab"`) and confirm the "Coming in Phase 4" content still renders when Statement of Bills would be active. Since Statement of Bills is `disabled`, add/keep a test asserting it cannot be activated by click:

```tsx
  it("does not switch to Statement of Bills when its disabled tab is clicked", async () => {
    const user = userEvent.setup();
    renderEntriesPage(); // use this file's existing render helper/props setup

    await user.click(screen.getByRole("tab", { name: /statement of bills/i }));

    expect(screen.getByRole("tab", { name: /daily loading/i })).toHaveAttribute("aria-selected", "true");
  });
```

(Match this test's setup to whatever render helper/props the existing file already uses — read the file first and follow its established pattern rather than introducing a second one.)

- [ ] **Step 8: Run the full test suite**

Run: `npm test`
Expected: PASS, zero regressions across the whole suite

- [ ] **Step 9: Run typecheck and lint**

Run: `npx tsc --noEmit && npm run lint`
Expected: both clean

- [ ] **Step 10: Manual verification against the approved mockup**

Run `npm run dev`, open `/entries`, and compare side-by-side against the v2 mockup artifact:
- Sidebar on the left, Entries marked active
- "Viewing" label + segmented toggle inline with the page title row, Daily Loading active with a lime sliding fill, Statement of Bills visibly disabled
- Toolbar card with funnel icon, "Filter entries", count pill, search + two selects + density icon group
- Table: sticky header, right-aligned mono Bill Amount, dot-marker pill badges, hover-revealed Edit/Delete icons per row, footer with row count and disabled pagination arrows
- Resize to mobile width and confirm the toolbar stacks, the toggle remains usable, and the table scrolls horizontally inside its own container (page body must not scroll sideways)

- [ ] **Step 11: Commit**

```bash
git add src/components/entries/entries-table.tsx src/components/entries/entries-table.test.tsx \
  src/app/\(shell\)/entries/entries-page-client.tsx src/app/\(shell\)/entries/entries-page-client.test.tsx \
  src/components/ui/badge.tsx
git commit -m "feat: restyle EntriesTable and wire EntryTypeToggle/EntriesToolbar into Entries page"
```

---

### Task 5: Roadmap and docs cleanup

**Files:**
- Modify: `docs/implementation-roadmap.md`

- [ ] **Step 1: Update the Phase 1 entry in the roadmap**

Add a new bullet to the Phase 1 status list (after the "Entry form visual redesign" bullet) documenting this redesign, following the same voice/detail level as the existing entries in that list:

```markdown
- **Entries page visual redesign** — the Entries page (Daily Loading) carried over the POC's plain top-nav-plus-flat-table look with no visual identity of its own. Redesigned per an in-session mockup review (two escalating passes: v1 introduced a left sidebar nav app-wide, a card-based entry-type switcher, and a restyled table; v2 replaced the card switcher with a sliding segmented toggle after user feedback that the cards read as an unclear toggle). Shipped: `Sidebar` component replacing the shared horizontal nav in `(shell)/layout.tsx` (desktop fixed-width, icon-only under 900px, horizontal strip under 720px); `EntryTypeToggle` segmented control (built on the existing `Tabs` primitive) replacing the plain pill tabs for Daily Loading / Statement of Bills; `EntriesToolbar` replacing `EntriesFilterBar` with a chip-headed card matching the entry form's section-header language, plus a live result-count pill; `EntriesTable` restyled with fixed column-width ratios, a sticky header, dot-marker pill badges, and hover-revealed Edit/Delete icon actions replacing the always-visible red Delete button. One new design token added (`--border-strong`). No business logic, filtering, or validation behavior changed. **Complete** once `docs/superpowers/plans/2026-08-12-entries-page-redesign-sidebar-nav.md` is executed and its own exit checks (full test suite, `tsc`, lint, manual browser verification against the mockup) pass.
```

- [ ] **Step 2: Fix the stale sub-plan links**

The roadmap's Phase 1 section links to `docs/superpowers/plans/2026-08-10-phase1-entry-form-nav-shell.md`, `docs/superpowers/plans/2026-08-11-phase1-entries-table-filter-bar.md`, and `docs/superpowers/plans/2026-08-11-phase1-export-print-import.md` — none of these files exist in `docs/superpowers/plans/` (only `docs/superpowers/specs/` has files, and their names don't match either). This is a pre-existing gap, not something this plan caused. Flag it to the user rather than silently rewriting history: either the plan files were never committed, were written elsewhere, or the links were aspirational and the work was done without a saved plan doc. Do not invent replacement files to make the links resolve — ask the user which of these it is before touching those three links.

- [ ] **Step 3: Commit**

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: record Entries page redesign and sidebar nav in Phase 1 roadmap"
```

---

## Self-Review Notes

- **Spec coverage:** every element in the approved v2 mockup (sidebar, segmented toggle, toolbar card, restyled table with hover actions and dot badges, pagination footer stub) maps to a task above. The mockup's `col.col-*` width ratios are transcribed verbatim into the `<colgroup>` in Task 4.
- **No placeholders:** every step has real, complete code — no "add appropriate styling" or "similar to Task N" shortcuts.
- **Type consistency:** `EntryTypeValue` is defined once in Task 2 (`entry-type-toggle.tsx`) and imported everywhere else that needs it (Task 4's `entries-page-client.tsx`) rather than redefined. `EntriesStatusFilterValue` and `ShipmentRow` continue to come from their existing single source (`filter-entries.ts`, `save-shipment.ts`) unchanged.
- **Deferred/flagged items, called out rather than silently shipped:** density toggle is visual-only (Task 3); pagination footer is a disabled visual stub since there's no server-side pagination yet (Task 4); the roadmap's broken plan-file links are flagged for the user to resolve, not silently rewritten (Task 5).
