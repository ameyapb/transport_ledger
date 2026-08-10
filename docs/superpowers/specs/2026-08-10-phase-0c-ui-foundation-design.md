# Phase 0c — UI Foundation ("shopping together") — Design

**Date:** 2026-08-10
**Roadmap reference:** [implementation-roadmap.md](../../implementation-roadmap.md), Phase 0 → 0c.

## Goal

Install shadcn/ui + Tailwind as the base component layer and lock a visual identity (colors, fonts, radius, table/badge/modal/stat-tile shapes) that every later phase builds against. No feature logic — the deliverable is a themed style reference, not working app screens.

## Shopping process

The roadmap describes browsing shadcn's theme gallery and uiverse.io together. In practice: the user browsed [ui.shadcn.com/create](https://ui.shadcn.com/create) themselves (a theme generator, not a fixed gallery) and picked a specific configuration, preset id `b2CREEVd2`. uiverse.io was considered and explicitly skipped — shadcn's default `Button`/`Input`, once themed with the tokens below, was judged sufficient without an extra round of component shopping.

## Visual identity

Departs from the POC's dense, mono-heavy, uppercase-label "terminal ledger" look. Keeps a dark theme but executes it as a modern SaaS dashboard: more spacing, mostly sans-serif, mono reserved narrowly for tabular numbers.

**Accent color:** lime green (not the POC's amber) — the user's explicit choice after reviewing the shadcn picker.

**Radius:** `0` (sharp corners, no rounding) — matches the preset's "Radius: None" setting.

### Design tokens (from shadcn preset `b2CREEVd2`, applied verbatim)

```css
:root {
  --background: oklch(1 0 0);
  --foreground: oklch(0.148 0.004 228.8);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.148 0.004 228.8);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.148 0.004 228.8);
  --primary: oklch(0.841 0.238 128.85);
  --primary-foreground: oklch(0.405 0.101 131.063);
  --secondary: oklch(0.967 0.001 286.375);
  --secondary-foreground: oklch(0.21 0.006 285.885);
  --muted: oklch(0.963 0.002 197.1);
  --muted-foreground: oklch(0.56 0.021 213.5);
  --accent: oklch(0.963 0.002 197.1);
  --accent-foreground: oklch(0.218 0.008 223.9);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.925 0.005 214.3);
  --input: oklch(0.925 0.005 214.3);
  --ring: oklch(0.723 0.014 214.4);
  --chart-1: oklch(0.845 0.143 164.978);
  --chart-2: oklch(0.696 0.17 162.48);
  --chart-3: oklch(0.596 0.145 163.225);
  --chart-4: oklch(0.508 0.118 165.612);
  --chart-5: oklch(0.432 0.095 166.913);
  --radius: 0rem;
  --sidebar: oklch(0.987 0.002 197.1);
  --sidebar-foreground: oklch(0.148 0.004 228.8);
  --sidebar-primary: oklch(0.648 0.2 131.684);
  --sidebar-primary-foreground: oklch(0.986 0.031 120.757);
  --sidebar-accent: oklch(0.963 0.002 197.1);
  --sidebar-accent-foreground: oklch(0.218 0.008 223.9);
  --sidebar-border: oklch(0.925 0.005 214.3);
  --sidebar-ring: oklch(0.723 0.014 214.4);
}

.dark {
  --background: oklch(0.148 0.004 228.8);
  --foreground: oklch(0.987 0.002 197.1);
  --card: oklch(0.218 0.008 223.9);
  --card-foreground: oklch(0.987 0.002 197.1);
  --popover: oklch(0.218 0.008 223.9);
  --popover-foreground: oklch(0.987 0.002 197.1);
  --primary: oklch(0.768 0.233 130.85);
  --primary-foreground: oklch(0.405 0.101 131.063);
  --secondary: oklch(0.274 0.006 286.033);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.275 0.011 216.9);
  --muted-foreground: oklch(0.723 0.014 214.4);
  --accent: oklch(0.275 0.011 216.9);
  --accent-foreground: oklch(0.987 0.002 197.1);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.56 0.021 213.5);
  --chart-1: oklch(0.845 0.143 164.978);
  --chart-2: oklch(0.696 0.17 162.48);
  --chart-3: oklch(0.596 0.145 163.225);
  --chart-4: oklch(0.508 0.118 165.612);
  --chart-5: oklch(0.432 0.095 166.913);
  --sidebar: oklch(0.218 0.008 223.9);
  --sidebar-foreground: oklch(0.987 0.002 197.1);
  --sidebar-primary: oklch(0.768 0.233 130.85);
  --sidebar-primary-foreground: oklch(0.274 0.072 132.109);
  --sidebar-accent: oklch(0.275 0.011 216.9);
  --sidebar-accent-foreground: oklch(0.987 0.002 197.1);
  --sidebar-border: oklch(1 0 0 / 10%);
  --sidebar-ring: oklch(0.56 0.021 213.5);
}
```

Both light and dark tokens are defined (shadcn ships both), but dark is the app's primary/default mode, matching the POC. No dedicated light-mode UI work is planned this phase.

### Typography

- **Heading + body:** Roboto, loaded via `next/font/google`, replacing the current Geist Sans/Geist Mono scaffold defaults.
- **Numeric/tabular data:** one mono font (JetBrains Mono, via `next/font/google`) reserved narrowly for amounts, IDs, and dates inside tables — not used for headings, labels, or general UI chrome. This is the one piece of the POC's mono-heavy identity that carries forward, scoped down.

### Icons

`lucide-react` (shadcn's default icon library). The shadcn picker showed "Phosphor Icons" as an option, but lucide-react is better integrated with shadcn's own component recipes, so the user approved using it instead of switching libraries.

## Component styling decisions

| Component | Decision |
|---|---|
| **Badge / status pill** | Rounded pill shape, background tinted per status family (paid = green, partial = warning tone, pending = red/neutral), small text. Built as shadcn `Badge` variants, not the default solid style. |
| **Table** | Dense row height, bordered, tabular-number formatting (mono font) for amount/date/ID columns, clean sans-serif headers (not the POC's uppercase-mono headers). shadcn `Table` primitive with custom row/cell classes. |
| **Dialog / modal** | shadcn `Dialog` as-is, no custom shell — its sticky-header layout already resembles the POC's modal shape closely enough once themed. |
| **Stat tile** | shadcn `Card` as the base: small muted-foreground label, large bold Roboto value below. Simpler than the POC's uppercase-mono-label treatment. |
| **Button / Input** | shadcn defaults, themed with the tokens above. uiverse.io was considered for these and explicitly skipped (see Shopping process). |

## Dependencies (approved)

- `shadcn/ui` CLI-scaffolded: adds `components.json`, `src/lib/utils.ts` (`cn` helper), Radix UI primitives, `class-variance-authority`, `clsx`, `tailwind-merge`.
- `lucide-react` for icons.
- No new packages for fonts — Roboto and the mono font both load via `next/font/google`, already a project dependency (`next`).

Installed via standard `npx shadcn@latest init` (not the `--preset` flag) so the CLI's file scaffolding is predictable and doesn't restructure `layout.tsx` in unexpected ways. The exact token values above are then hand-applied into `src/app/globals.css`, replacing the current placeholder `--background`/`--foreground` values.

## Deliverable: `/style-guide` route

A static route (`src/app/style-guide/page.tsx`), not wired to Supabase, showing the theme applied to representative fake data:
- A row of 3-4 stat tiles.
- A small data table with a few rows and status pills covering each status color (paid/partial/pending).
- A button that opens a themed `Dialog`.

This becomes the reference Phase 1+ builds against, per the roadmap's Phase 0 exit criteria ("locked visual style... applied to a couple of sample components on the deployed shell").

## Explicitly out of scope for this phase

- Real navigation shell / tab structure (Dashboard, Entries, Documents, Bills, Trash) — built incrementally as each phase lands its own tab.
- Any change to the homepage (`src/app/page.tsx`) beyond what's needed to link to `/style-guide`, if anything.
- uiverse.io component shopping (buttons, inputs, loaders) — explicitly skipped, see Shopping process.

## Testing

Since this phase ships no business logic, testing is limited to what's practical for a static UI shell:
- Build passes (`npm run build`) with the new theme tokens and font loading in place.
- Existing test suite (`npm run test`) continues to pass unchanged — no logic touched.
- Manual verification: `/style-guide` renders correctly in a browser, dark theme applied, badges show distinct colors per status, dialog opens/closes, table renders with mono-formatted numeric columns.
