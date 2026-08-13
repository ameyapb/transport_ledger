# Dashboard Stat Tile Redesign — "Hero Rail"

**Status:** Approved, ready for implementation plan.
**Scope:** Visual redesign of the 6 existing Dashboard stat tiles only. Recent Entries table (Phase 3 sub-plan 2) is unaffected and remains a separate, not-yet-implemented piece of work.

## Context

Phase 3 sub-plan 1 shipped the Dashboard's 6 stat tiles as plain `Card` components — a muted label, a bare number, optional red text for warning-tone tiles. Functionally complete but visually flat compared to the redesigned Entry form and Entries page, which established a bolder visual language (icon chips, accent rails, monospace numerics, joined-panel layouts with hairline dividers).

Three escalating mockup passes were reviewed in-browser (Artifact: stat-tile mockups, 2026-08-13). The user picked **Pass 3, "Hero Rail"** — the boldest of the three, styled as one joined panel rather than a grid of separate cards.

**Explicit data constraint (settled during review):** the mockup's Pass 3 also showed illustrative trend badges (e.g. "+4.2%") and context sublines (e.g. "+52 vs last month", "27.7% of billed", "18 shipments affected"). These were placeholders, not real data — `computeDashboardStats` has no period-over-period comparison and the POC spec (§3.1) defines exactly 6 tiles with no trend/delta/percentage-of-total concept anywhere. **This redesign ships with real data only: icon, value, label, and a tone-weighted accent bar. No trend badges, no sublines, no invented metrics.** Adding real trend data later (if ever wanted) is a separate, future scoping decision requiring a new aggregation query — out of scope here.

## Visual design

**Layout:** the 6 tiles join into a single bordered block (`border-border-strong`, matching the Entries table's fixed-ratio column treatment) instead of 6 separate gapped cards. A 3-column grid on desktop; hairline dividers (`border-border-strong`, 1px) separate tiles right and bottom, with no divider on the outer edge (last column, last row). Responsive collapse follows the same breakpoints as the current `DashboardStatTiles` grid (1 col mobile, 2 col `sm`, 3 col `xl`) — dividers must resize their conditional logic (`:nth-child`) accordingly per breakpoint, or a simpler responsive approach (e.g. `divide-x`/`divide-y` utilities keyed to the same breakpoints) may be used if it's cleaner in Tailwind.

**Per-tile anatomy, top to bottom:**
1. **Top accent bar** — a 2.5px bar spanning the tile's top edge, in `--primary` (default tone) or `--destructive` (warning tone). Full-width (not partial/weighted — the mockup's variable bar length implied a %-of-something value we don't have; a solid full-width bar communicates tone without a fake magnitude).
2. **Icon chip** — 30x30px, `rounded-md`, background `tone-color/18%`, icon in the tone color, `lucide-react` icon sized 16px. One icon per tile (mapped below).
3. **Value** — monospace (`font-mono`), large (~30px), bold (`font-bold`/800), tabular numerics not required here since it's a single standalone figure per the dataviz stat-tile guidance (proportional figures for display-size numbers, `tabular-nums` reserved for table columns). Warning-tone tiles render the value in `--destructive`.
4. **Label** — small, uppercase, tracked (`text-[11px] font-semibold tracking-wide uppercase text-muted-foreground`), sentence matching the existing tile labels exactly (Total Shipments, Total Billed, Received, Balance Due, Total Shortage, Toll Pending).

No trend pill, no subline, no sparkline in this pass.

**Icon mapping** (lucide-react, matching mockup):
| Tile | Icon |
|---|---|
| Total Shipments | `Truck` |
| Total Billed | `Receipt` (or existing project convention if one already exists for billing) |
| Received | `CheckCircle2` / `Check` |
| Balance Due | `AlertCircle` |
| Total Shortage | `AlertTriangle` |
| Toll Pending | `Landmark` / toll-booth-style icon — confirm nearest available in the installed `lucide-react` version |

Exact icon names to be confirmed against the installed `lucide-react` package during implementation (mockup used generic SVGs, not real lucide icons).

**Tone rule:** unchanged from today — `tone: "warning"` on Balance Due, Total Shortage, Toll Pending; `tone: "default"` on the other 3, per the existing `DASHBOARD_STAT_TILES` config in `src/lib/constants/dashboard.ts`. No new tone values introduced.

## Component changes

- **`StatTile` (`src/components/dashboard/stat-tile.tsx`)** — rewritten to the new anatomy (accent bar, icon chip, mono value, uppercase label). Gains an `icon: LucideIcon` prop (new, required — every tile has one). Keeps `label`, `value`, `tone` as today. Drops the `Card`/`CardHeader`/`CardContent` shadcn wrapper in favor of a plain `div` matching the joined-panel structure (that wrapper doesn't fit a divider-based joined layout).
- **`DashboardStatTiles` (`src/components/dashboard/dashboard-stat-tiles.tsx`)** — grid changes from gapped `grid grid-cols-* gap-4` to a bordered, divided grid (border on the outer container, dividers between cells, no gap). Passes the new `icon` per tile.
- **`DASHBOARD_STAT_TILES` (`src/lib/constants/dashboard.ts`)** — each entry gains an `icon: LucideIcon` field alongside `key`, `label`, `tone`.
- **No changes** to `computeDashboardStats`, `DashboardStats` type, `get-active-shipments-for-dashboard.ts`, or `dashboard/page.tsx` data flow — this is a pure presentation change over the same 6 numbers.

## Testing

- `stat-tile.test.tsx` — update existing tests for the new markup (label/value still queryable by text; warning tone still asserted, but the class assertion moves from `text-destructive` on the value's own check — verify against actual rendered class). Add a case asserting the icon renders (e.g. by `role="img"` or a test id, whichever matches existing icon-testing convention in the codebase — check `computed-value-card.test.tsx` or similar for precedent).
- `dashboard-stat-tiles.test.tsx` — existing 3 tests (6 labels render, shipment count as plain number, money tiles via `formatCurrency`) should continue to pass unchanged since the data contract doesn't change. Add a case confirming no trend/delta text renders (guards against scope creep back in later).

## Out of scope (explicitly deferred)

- Trend badges / period-over-period deltas — no data source exists; would need a new aggregation (e.g. current vs. previous month shipment sets).
- Context sublines ("% of billed", "shipments affected") — not part of the POC spec's §3.1 tile definitions; would be new derived metrics, not a styling change.
- Sparklines — same data gap as trend badges.
- Recent Entries table — separate, already-tracked sub-plan (Phase 3 sub-plan 2).
