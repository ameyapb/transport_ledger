# Phase 4 Sub-plan 4 — App-wide alert banner + nav badge

**Status:** Design
**Spec reference:** [manifest-ledger-spec.md §7.4](../manifest-ledger-spec.md) (line 324-325)
**Roadmap reference:** [implementation-roadmap.md](../implementation-roadmap.md) Phase 4 Sub-plan 4

## Goal

Surface document expiry/age warnings app-wide, not just when a user happens to open the Documents tab. Two pieces, both driven by the same count:

1. A dismissible banner rendered below the header, above tab content, on every page, whenever any tracked date (or vehicle age) is expired or within the warning window.
2. A count badge on the Documents nav item showing the same total.

Spec text: *"⚠ N expired · M renewing within {warnDays} days — vehicle documents/insurance need attention," with a "View Documents" shortcut and a session-only "Dismiss."*

## Non-goals

- No new schema or migration. This reads existing `doc_partitions`/`doc_columns`/`doc_rows`/`app_settings` data.
- No change to the Documents table's own per-cell badges (`document-cell.tsx`) — this sub-plan only aggregates what's already computed there into a single app-wide count.
- No persistence of dismissal beyond the browser tab session (no DB column, no cookie).

## Data flow

### Aggregation helper

New pure function `computeDocumentAlertCounts(partitions, warnDays)` in `src/lib/documents/document-alert-counts.ts`:

- Iterates every partition, every row, every **date-type** column.
- For the column matching `partition.ageColumn`, buckets with `bucketVehicleAgeStatus(value, row.ignoreAge)`.
- For every other date-type column, buckets with `bucketExpiryStatus(value, warnDays)`.
- Counts `"expired"` and `"warning"` buckets across all of the above.
- Returns `{ expiredCount: number; warningCount: number }`.

This exactly mirrors the per-cell bucketing already done in [document-cell.tsx](../../src/components/documents/document-cell.tsx) (lines 42-47), so the banner/badge total always matches what a user would count manually on the Documents page. No duplicated bucketing logic — this helper only aggregates, reusing `bucketExpiryStatus`/`bucketVehicleAgeStatus` as-is.

### Fetch point

`(shell)/layout.tsx` currently fetches only `getCurrentProfile()`. It will additionally call `getDocPartitionsWithData()` (the same query already used by the Documents page) in the same `Promise.all`, then call `computeDocumentAlertCounts` on the result.

This runs on every page navigation, not just Documents. Given current data volume (5 partitions, roughly 100 rows total per Phase 4 sub-plan 1), the extra query cost is negligible; revisit only if this becomes measurably slow as data grows (YAGNI — no premature count-only query path).

## Components

### `DocumentAlertBanner` (new, client component)

`src/components/shell/document-alert-banner.tsx`

Props: `expiredCount: number`, `warningCount: number`, `warnDays: number`.

- Renders nothing if `expiredCount === 0 && warningCount === 0`.
- Renders nothing if the current counts match a dismissed pair stored in `sessionStorage` (see below).
- Otherwise renders a banner with the spec's copy template, a "View Documents" link (`/documents`), and a "Dismiss" button.
- Copy template and the sessionStorage key both live in `src/lib/constants/documents-ui.ts` as named constants (no magic strings).

**Dismiss semantics:** Dismissing writes the *current* `{expiredCount, warningCount}` pair (not a plain boolean) to `sessionStorage`. On every render, the banner compares live counts against the stored dismissed pair:
- Live counts equal dismissed pair → stay hidden.
- Live counts differ (e.g. a new document expired since dismissal) → banner reappears, since this is new information the user hasn't dismissed yet.

This satisfies "session-only" (cleared on tab close, since sessionStorage is tab-scoped) while avoiding a stale dismissal masking a genuinely new expiry within the same tab session.

Read/write happens in a `useEffect` after mount (same SSR-hydration-safety pattern already used in `document-cell.tsx` for "today"-dependent status, since `sessionStorage` is unavailable during server render).

### `Sidebar` nav badge

`src/components/shell/sidebar.tsx` gets a new optional prop `documentAlertCount: number`. Rendered as a small count pill immediately after the "Documents" label in the nav item, matching the existing pill/badge visual language already established for status badges elsewhere in the app (Phase 0 badge/status-pill style). Hidden when count is 0 — consistent with the banner's own zero-count hidden state.

## Wiring

`(shell)/layout.tsx`:

```
const [profile, { partitions, warnDays }] = await Promise.all([
  getCurrentProfile(),
  getDocPartitionsWithData(),
]);
const { expiredCount, warningCount } = computeDocumentAlertCounts(partitions, warnDays);
```

- `Sidebar` receives `documentAlertCount={expiredCount + warningCount}`.
- `DocumentAlertBanner` renders between `BrandStrip` and the page content, receiving `expiredCount`, `warningCount`, `warnDays`.

## Error handling

`getDocPartitionsWithData()` already returns empty arrays / default `warnDays` on missing data (existing behavior, unchanged). No new error states introduced — worst case (query failure) yields `expiredCount = warningCount = 0`, which simply hides the banner/badge rather than breaking navigation. This is acceptable degradation, not a silent data-loss concern (no financial/ledger data involved).

## Testing

- `computeDocumentAlertCounts`: unit tests covering — mixed expired/warning/ok/none dates across multiple partitions and columns; age-column rows respecting `ignoreAge`; a date column with an empty/invalid value contributing nothing; `warnDays = 0` disabling the warning bucket (mirrors the existing `bucketExpiryStatus` fix).
- `DocumentAlertBanner`: component tests covering — hidden at zero counts; visible with correct copy at N/M > 0; dismiss hides it; dismiss persists across a simulated remount with the same counts; a changed count after dismissal makes it reappear.
- `Sidebar`: existing tests extended to cover badge presence/absence and count display.

## Files touched

- `src/lib/documents/document-alert-counts.ts` (new) + test
- `src/components/shell/document-alert-banner.tsx` (new) + test
- `src/lib/constants/documents-ui.ts` (edit — add banner copy + sessionStorage key constants)
- `src/components/shell/sidebar.tsx` (edit — badge prop/rendering) + test update
- `src/app/(shell)/layout.tsx` (edit — fetch + wire counts)

Five files/areas touched, within the project's phase-sizing ceiling for a single session.
