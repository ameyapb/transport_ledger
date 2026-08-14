# Phase 4 Sub-plan 2 — Core Table View + Expiry/Age Status Rules — Design

**Status:** approved, ready for implementation planning.

## Scope

Application layer only — no schema changes (sub-plan 1 already shipped `doc_partitions`, `doc_columns`, `doc_rows`, `app_settings` live). This sub-plan's exit state: the Documents nav page renders a real, generic table per partition, driven entirely by `doc_columns`/`doc_rows`; date cells show Expired/Warning/OK status per the global `warn_days` setting; the Vehicle Documents partition's `regDate` column shows the 8-year age rule instead, with a per-row "Ignore Age" exemption; every cell is a live, debounced, auto-saving input with no explicit Save step.

Per [docs/implementation-roadmap.md](../../implementation-roadmap.md), Add Row / Add Column / Add Partition (sub-plan 3) and the app-wide alert banner + nav badge (sub-plan 4) are explicitly out of scope here.

## Background

Spec references: [docs/manifest-ledger-spec.md](../../manifest-ledger-spec.md) §7.1 (expiry status), §7.2 (vehicle age rule), §7.3 (extensibility — the "live auto-save, no Save step" requirement applies now even though Add Row/Column/Partition themselves land in sub-plan 3). Schema reference: [docs/superpowers/specs/2026-08-14-phase4-subplan1-documents-schema-seed-design.md](2026-08-14-phase4-subplan1-documents-schema-seed-design.md).

Known POC bug being fixed here per this repo's bug policy: `warn_days` could never actually be set to `0` (silently coerced back to 30). The schema already avoids constraining `app_settings.value` away from `'0'`; this sub-plan's read/compute layer must correctly treat `warnDays = 0` as "disable the warning window" (only Expired/OK possible, no Warning state).

## Architecture

### Pages/components

- `src/app/(shell)/documents/page.tsx` (server component) — replaces the current `<p>Coming in Phase 4.</p>` stub. Fetches, in one bundle, all active `doc_partitions` (sorted by `sort_order`) with their active `doc_columns` (sorted by `sort_order`) and active `doc_rows`, plus `warn_days` from `app_settings`. Also fetches `getCurrentProfile()` for role gating. Passes everything to `DocumentsPageClient`.
- `src/components/documents/documents-page-client.tsx` ("use client") — holds `activePartitionId` state (defaults to the first partition), renders a **vertical `Tabs`** matching the `/settings` page's pattern (one tab per partition, each with a row-count badge), and renders `DocumentsTable` for the active partition's columns/rows.
- `src/components/documents/documents-table.tsx` — generic table, no partition-specific hardcoding. Column set and order come entirely from the active partition's `doc_columns`. Appends a pinned "Ignore Age" checkbox column only when `partition.age_column` is non-null (i.e. only ever visible on Vehicle Documents, but not hardcoded to that partition by name). Reuses the sticky-header/`overflow-x-auto` table shell conventions from `EntriesTable`.
- `src/components/documents/document-cell.tsx` — one cell, type-dispatched from `doc_columns.type`:
  - `text`/`number`: plain input, debounced auto-save.
  - `date`: native `<input type="date">`, save-on-change (no debounce needed — the picker commits a whole value at once). If this column is the partition's `age_column`, renders the vehicle-age badge instead of the plain-expiry badge; otherwise renders the plain-expiry badge next to/around the input.
- `src/components/documents/ignore-age-cell.tsx` — checkbox bound to `doc_rows.ignore_age`, save-on-change (no debounce — checkboxes don't need one).

### Data layer

- `src/lib/supabase/queries/documents.ts` — `getDocPartitionsWithData()`: one function performing the parallel fetch (partitions, columns, rows, `warn_days`) and assembling them into a nested shape (`DocPartition[]`, each with `columns: DocColumn[]` and `rows: DocRow[]`), mirroring the `entry-form-lookups.ts` "bundle fetch" precedent. Hand-written types colocated here:
  ```ts
  type DocColumnType = "text" | "number" | "date";
  interface DocColumn { id: string; key: string; label: string; type: DocColumnType; sortOrder: number }
  interface DocRow { id: string; values: Record<string, string>; ignoreAge: boolean }
  interface DocPartition { id: string; name: string; sortOrder: number; ageColumn: string | null; columns: DocColumn[]; rows: DocRow[] }
  ```
- `src/lib/actions/update-doc-cell.ts` ("use server") — `updateDocCellValue({ rowId, columnKey, value }: { rowId: string; columnKey: string; value: string })`:
  - Role check first (`getCurrentProfile()` + `hasRole(profile, [ADMIN, USER])`), returning the shared not-authorized error on failure — matches `save-shipment.ts` convention.
  - Updates via a jsonb merge, **not** a full-object overwrite, so two cells on the same row saving concurrently never clobber each other. The Supabase JS query builder has no native jsonb-merge operation, so this requires one small Postgres function added to the master migration, called via `.rpc()`:
    ```sql
    create function set_doc_row_value(p_row_id uuid, p_key text, p_value text)
    returns void
    language sql
    as $$
      update doc_rows set values = values || jsonb_build_object(p_key, p_value) where id = p_row_id;
    $$;
    ```
    This mirrors the migration's existing pattern of small SQL functions (`set_updated_at`, `current_user_role`) — the RLS `update` policy on `doc_rows` from sub-plan 1 still applies to the underlying `update` this function performs (Postgres SQL functions run with the caller's row-level permissions unless declared `security definer`, which this is not). Confirmed with the user: this small additive schema change (one function, no new table/column) is approved over the read-then-write alternative, since it's race-free by construction and consistent with the migration's existing function pattern.
  - Returns `{ success: true } | { success: false; error: string }`.
- `src/lib/actions/update-doc-row-ignore-age.ts` — same shape, `updateDocRowIgnoreAge({ rowId, ignoreAge }: { rowId: string; ignoreAge: boolean })`, plain column update (not jsonb).

### Status logic (pure functions, no React, fully unit-testable)

- `src/lib/documents/expiry-status.ts` — `bucketExpiryStatus(dateValue: string, warnDays: number): "expired" | "warning" | "ok" | "none"`.
  - `"none"` — blank string or unparseable date.
  - `"expired"` — date is strictly before today.
  - `"warning"` — `warnDays > 0` and date is today or within `warnDays` days out, inclusive on both ends.
  - `"ok"` — otherwise.
  - `warnDays = 0` means the warning branch never fires — only `expired`/`ok`/`none` possible, fixing the POC bug at the read layer per the sub-plan 1 design's intent.
- `src/lib/documents/vehicle-age-status.ts` — `bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): "expired" | "warning" | "ok" | "none"`.
  - `ignoreAge === true` → always `"none"`, regardless of date.
  - Blank/unparseable `regDateValue` → `"none"`.
  - Age computed as `(today − regDate) / 365.25` days.
  - `"expired"` at age ≥ 8 years.
  - `"warning"` within 3 months of turning 8 (i.e. age ≥ 7 years 9 months and < 8 years).
  - `"ok"` otherwise.

### Badge tones

Two new `badgeVariants` tones added to `src/components/ui/badge.tsx`: `expired` (red, reuses the visual weight of an existing danger-tone if one exists, else a new red dot variant matching the `paid`/`partial` dot-badge style) and `warning` (amber). `"ok"`/`"none"` render with no badge (matches spec §7.1: "OK — otherwise, no distinct color, default styling").

### Auto-save UX

- `src/hooks/use-doc-cell-autosave.ts` — feature-scoped hook (alongside `use-entry-form.ts`, per the `src/hooks/` vs `src/lib/hooks/` split the codebase already uses: `src/lib/hooks/` for generic/reusable, `src/hooks/` for feature-specific).
  - Holds local `value` state seeded from the row's current value, plus `status: "idle" | "saving" | "saved" | "error"`.
  - For `text`/`number` columns: on every keystroke, update local value immediately (so typing feels instant) and restart a 500ms debounce timer; on timer fire, call the save action.
  - For `date` columns and the Ignore Age checkbox: no debounce — call the save action immediately on `onChange`/`onCheckedChange`.
  - On save start: `status = "saving"`. On success: `status = "saved"` for ~1.5s then back to `"idle"` (brief checkmark). On failure: `status = "error"` (red border on the cell) plus a toast naming the row and column label (e.g. `Could not save "Fitness" for MH04KF8754`) — row identity for the toast resolved via the partition's first text-typed column value (or `srNo` if present) as a human-readable row label, falling back to a generic "this row" if no text column exists.
- **Role gating:** for the `other` role, `DocumentsTable` renders every cell as plain static text (no `<input>`, no checkbox, no save affordance at all) — decided per your answer that only admin+user can edit, matching the RLS matrix already shipped in sub-plan 1.

## Error handling

- Debounced save failures never lose the user's typed value — local state stays as typed; only the save status flips to `"error"`. The user can retry by editing the cell again (which restarts the debounce/save cycle) or the field naturally retries next edit.
- If the initial page-load fetch (`getDocPartitionsWithData`) fails, it throws and surfaces via Next.js's default server-component error handling — `entries/page.tsx` has no bespoke error boundary today, so this sub-plan does not introduce one either, staying consistent with the existing pattern.

## Testing

- **Pure logic** (`expiry-status.ts`, `vehicle-age-status.ts`): full boundary-case unit coverage — exactly `warnDays` days out (inclusive), `warnDays = 0` (no warning state reachable), exactly 8 years old, the 3-month-warning boundary, `ignoreAge = true` short-circuit, blank/unparseable dates.
- **Server actions** (`update-doc-cell.ts`, `update-doc-row-ignore-age.ts`): mocked-Supabase-chain tests following the `save-shipment.test.ts` pattern — auth-rejection path (role not in allowed list, DB never touched) and success path.
- **Components**: `DocumentsTable` renders the correct column set per partition fixture; `DocumentCell` shows the correct badge tone given a date/`warnDays` fixture and given the age-column path; debounce behavior verified with fake timers (types → timer not yet fired → no save call → timer advances → save call fires once); `other`-role rendering shows disabled/plain cells with no inputs.

## Explicitly out of scope for this sub-plan

- Add Row / Add Column / Add Partition (sub-plan 3).
- Soft-delete / role-gated delete for doc rows (sub-plan 3).
- App-wide alert banner and Documents nav badge aggregation (sub-plan 4).
- Any UI for changing `warn_days` itself (still just seeded at `30`; an admin-editable control for it is not called out in the roadmap for this sub-plan and is deferred).
