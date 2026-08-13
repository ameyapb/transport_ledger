# Dashboard Stat Tile Redesign — "Hero Chart"

**Status:** Approved, ready for implementation plan.
**Scope:** Second visual pass over the 6 existing Dashboard stat tiles (supersedes the "Hero Rail" joined-grid layout). Recent Entries table and empty state (Phase 3 sub-plan 2) are unaffected.

## Context

The "Hero Rail" redesign (`docs/superpowers/specs/2026-08-13-dashboard-stat-tile-hero-rail-design.md`) shipped a joined 6-tile grid with icon chips and accent bars. After seeing it live, the user found it visually flat — uniform tile sizes, no hierarchy, static numbers. Three new layout directions (Featured Hero, Progress Rings, Bento Grid) were mocked up in-browser; the user picked the **Bento Grid** direction, then asked for a real bar chart in the featured tile instead of the grid's illustrative sparkline filler.

Two chart approaches were explored (evenly-spaced bars vs. true date-gapped bars), then the user asked for shadcn's chart styling specifically (Recharts-backed `chart.tsx`), then supplied a reference screenshot (a "Contribution History" card: large chart panel with pill-shaped hover tooltip, generous padding, a 2-box info strip below the chart) and asked to match that polish level. The final approved mockup (`hero-chart-polished.html`) adapts that reference's composition to this app's real data and theme.

**New dependency, confirmed with user:** `recharts` (peer dependency of shadcn's `chart.tsx`) is added. No other new dependencies.

## Data change (real, no invented metrics)

`computeDashboardStats` and `DashboardStats` are unchanged. One new aggregation is added:

- **Shipments-per-day series** — count of active shipments grouped by `date_of_loading`, sorted ascending by date. Pure function over the same `ShipmentRow[]` already fetched for `computeDashboardStats`, so no new Supabase query. Sparse data (few distinct dates) is rendered as-is — no zero-filled fixed window, no fabricated points, per explicit user decision during mockup review.
- **Received-as-percent-of-billed** — `received / totalBilled` (guard divide-by-zero → 0 when `totalBilled` is 0), derived from existing `DashboardStats` fields. Used only as a caption under the "Received" info box; not a new stored/tested top-level stat, just a display-time derivation in the presentational layer.

## Visual design

**Overall layout:** two-column grid on desktop (`~1.4fr` chart panel, `1fr` side column of 3 compact tiles), collapsing to a single stacked column below `xl`. Replaces the Hero Rail's bordered/divided 6-cell grid entirely.

**Left: Shipment Activity chart panel** (`bg-card`, `rounded-2xl`, generous padding ~26-28px)
1. **Header** — "Shipment Activity" title (bold, ~17px) + subline "Last N shipments" (muted, small), where N = `totalShipments`.
2. **Bar chart** — shadcn `ChartContainer`/`ChartTooltip` over Recharts `BarChart`. One bar per distinct `date_of_loading` in ascending order, bar value = shipment count that day. Bars use the app's existing `--primary` token (the same green already used for default-tone accents/icon chips elsewhere on the dashboard), not the reference screenshot's gray — the reference was a composition/polish reference only, not a color reference. Active/hovered bar gets a brightened or `--primary-foreground`-tinted state for contrast, keeping the same hue rather than shifting to gray or a different color. X-axis: short date labels (e.g. "Aug 3"). No Y-axis labels (matches reference composition). Hover shows shadcn's pill-style tooltip: a dot in `--primary` + "Shipments" + bold count. Chart height ~130px.
3. **Info strip** — 2 boxes side by side below the chart, using the app's existing theme tokens (see note below on token usage, not a new surface color):
   - Box 1: **Total Billed** — value via `formatCurrency`, caption "across N shipments" (N = `totalShipments`).
   - Box 2: **Received** — value via `formatCurrency`, caption "{percent}% of billed" (the derived percent above; render "0%" when `totalBilled` is 0, no divide-by-zero crash).

   Info boxes use the app's existing card/muted-surface tokens (e.g. `bg-muted` or the nearest existing secondary-surface token already used elsewhere in the codebase — not a new gray introduced for this feature), consistent with the rest of the dashboard's dark theme.

**Right: side column, 3 stacked compact tiles** (reuses the existing icon-chip + value + label anatomy from `StatTile`, not a new component):
- Balance Due (warning tone)
- Total Shortage (warning tone)
- Toll Pending (default tone — unchanged from current `DASHBOARD_STAT_TILES` config; the reference/mockup's coloring was illustrative only, tone rules are not changing)

**Tone rule:** unchanged from `DASHBOARD_STAT_TILES` — `warning` on Balance Due and Total Shortage, `default` on Total Shipments, Total Billed, Received, Toll Pending. This redesign changes which tiles get chart-panel treatment vs. side-tile treatment, not the tone assignments themselves.

**Responsive:** below `xl`, the two-column grid collapses to a single column (chart panel first, then the 3 side tiles stacked or in a row) — matches the breakpoint convention already used by `DashboardStatTiles`' existing grid.

## Component changes

- **New: `DashboardShipmentActivityChart`** (`src/components/dashboard/dashboard-shipment-activity-chart.tsx`) — client component (Recharts requires client-side rendering). Props: `{ series: ShipmentsPerDay[]; totalShipments: number; totalBilled: number; received: number }`. Renders the chart panel including header, bar chart, and the 2-box info strip described above.
- **New: `computeShipmentsPerDay`** (`src/lib/dashboard/compute-shipments-per-day.ts`) — pure function `(shipments: ShipmentRow[]) => ShipmentsPerDay[]` where `ShipmentsPerDay = { date: string; count: number }`, grouped by `date_of_loading`, sorted ascending. Colocated test file per repo convention.
- **`StatTile`** (`src/components/dashboard/stat-tile.tsx`) — unchanged component, reused as-is for the 3 side tiles (Balance Due, Total Shortage, Toll Pending). No API changes.
- **`DashboardStatTiles`** (`src/components/dashboard/dashboard-stat-tiles.tsx`) — rewritten: drops the 6-cell bordered/divided grid, replaced with the two-column `DashboardShipmentActivityChart` + 3-tile side column layout described above. `DASHBOARD_STAT_TILES` config-driven iteration no longer applies uniformly — the config still defines label/tone/icon per stat key (reused for the 3 side tiles and for icon/label lookups), but the chart panel's Total Shipments/Total Billed/Received are no longer rendered as standalone `StatTile`s.
- **`DASHBOARD_STAT_TILES`** (`src/lib/constants/dashboard.ts`) — no structural change; still the source of label/tone/icon per stat key, consumed for the 3 remaining side tiles.
- **New dependency:** `recharts` (npm), plus shadcn's `chart.tsx` primitive added via the shadcn CLI (`npx shadcn add chart`), landing in `src/components/ui/chart.tsx` per existing `components.json` aliases.
- **No changes** to `computeDashboardStats`, `DashboardStats` type, `get-active-shipments-for-dashboard.ts`, or the Dashboard page's overall data-fetching flow — `computeShipmentsPerDay` is a second pure function called alongside `computeDashboardStats` in `dashboard/page.tsx`, over the same already-fetched `shipments` array.

## Testing

- `compute-shipments-per-day.test.ts` — new: empty list → `[]`; groups multiple shipments on the same date into one bucket with correct count; sorts output ascending by date; shipments with different dates each produce their own bucket.
- `dashboard-shipment-activity-chart.test.tsx` — new: renders "Shipment Activity" heading; renders "Last {totalShipments} shipments" subline; renders Total Billed and Received info boxes with `formatCurrency`-formatted values; renders correct received-percent-of-billed caption; renders "0%" (not `NaN%`/crash) when `totalBilled` is 0; renders one bar per series entry (assert via Recharts' rendered SVG structure or a test-id, whichever the installed shadcn `chart.tsx` scaffold supports).
- `dashboard-stat-tiles.test.tsx` — updated: asserts the 3 side tiles (Balance Due, Total Shortage, Toll Pending) render with correct label/value/tone; asserts the chart panel is present (can be a shallow check, e.g. the "Shipment Activity" heading, since deep chart behavior is covered by the chart component's own test); removes assertions tied to the old 6-cell grid structure.

## Out of scope (explicitly deferred)

- Zero-filled fixed date window (e.g. always showing last 14 days) — user chose "show as-is" for sparse data; revisit only if real usage shows the sparse chart reads poorly.
- Any additional Recharts chart types (line, area, pie) elsewhere in the dashboard — this spec only covers the one bar chart.
- Weekly/monthly bucketing toggle — daily buckets only, per approved mockup; not a user-facing setting.
- Trend badges / period-over-period deltas — still no data source for this, same as the prior Hero Rail spec's deferral.
