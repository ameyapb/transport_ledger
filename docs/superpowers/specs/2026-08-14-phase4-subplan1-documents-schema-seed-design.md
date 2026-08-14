# Phase 4 Sub-plan 1 — Documents Schema + Seed Data

**Status:** approved, ready for implementation planning.

## Scope

DB schema and seed data only. No UI, no query/action layer, no expiry or vehicle-age status logic — those land in sub-plans 2-4 per [docs/implementation-roadmap.md](../../implementation-roadmap.md). This sub-plan's exit state is: the 4 new tables exist in the live Supabase project, RLS matches the established role matrix, and the seed rows from the POC are present and correct.

## Background

Per spec §7 ([docs/manifest-ledger-spec.md](../../manifest-ledger-spec.md)), the Documents tab is a generic, user-extensible expiry/renewal tracker: 5 named "partitions" (Vehicle Documents, DSC, Company Insurance, Personal Insurance, Fixed Deposits), each with its own column set and rows. Two special behaviors sit on top of the generic table:

- **§7.1 Expiry status** — any `date`-typed column (except the age column) is colored Expired/Warning/OK based on a global, admin-configurable `warnDays` window (default 30). The POC has a known bug where `warnDays` can't be set to `0`; the real build must allow `0` to mean "disable the warning window."
- **§7.2 Vehicle age rule** — `regDate` on the Vehicle Documents partition only is age-tracked instead of expiry-tracked (8-year threshold, 3-month warning window, per-row "Ignore Age" exemption).

The roadmap's design intent (locked in Phase 4 planning) is JSONB-per-row storage, not EAV: Add Column (sub-plan 3) only appends `doc_columns` metadata, no migration or backfill write — existing rows simply read as blank for a key not yet present in their `values` blob.

## Tables

All 4 tables are added to the existing single pre-production migration file, `supabase/migrations/0001_phase1_shipments_and_config.sql`, per this repo's pre-production migration policy (CLAUDE.md).

### `doc_partitions`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | |
| `name` | `text not null` | e.g. "Vehicle Documents" |
| `sort_order` | `int not null` | display order of partitions/tabs |
| `age_column` | `text` | the `key` of the column that's age-tracked instead of expiry-tracked (e.g. `'regDate'`), or `null` if this partition has no age rule. Storing the key directly avoids a join just to know which column is special. |
| `deleted_at` | `timestamptz` | soft-delete |
| `created_at` | `timestamptz not null default now()` | |

### `doc_columns`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | |
| `partition_id` | `uuid not null references doc_partitions(id)` | |
| `key` | `text not null` | slugified key used inside `doc_rows.values` |
| `label` | `text not null` | display label |
| `type` | `text not null check (type in ('text','number','date'))` | matches the existing `profiles.role` pattern of text + CHECK, not a Postgres enum |
| `sort_order` | `int not null` | column display order within the partition |
| `deleted_at` | `timestamptz` | soft-delete |
| `created_at` | `timestamptz not null default now()` | |

Unique index: `(partition_id, key) where deleted_at is null` — enforces the spec's "duplicate-key column names rejected" rule (§7.3) at the DB layer, mirroring the `shipments_shipment_no_active_unique_idx` pattern already in the migration.

### `doc_rows`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid primary key default gen_random_uuid()` | |
| `partition_id` | `uuid not null references doc_partitions(id)` | |
| `values` | `jsonb not null default '{}'` | keyed by `doc_columns.key`; every value (text, number, or date) stored as a JSON string. Sub-plan 2's read layer casts per `doc_columns.type` when rendering or computing expiry/age status. |
| `ignore_age` | `boolean not null default false` | per-row exemption from the §7.2 vehicle age rule; meaningless outside the Vehicle Documents partition but kept as a plain column on every row rather than smuggled into `values`, since it's a structural flag, not user data |
| `deleted_at` | `timestamptz` | soft-delete |
| `created_at` | `timestamptz not null default now()` | |
| `updated_at` | `timestamptz not null default now()` | maintained by the existing `set_updated_at()` trigger, reused as-is |

All cell values are stored as JSON strings, including blank (`""`), matching how the POC's seed data already represents missing values — no null-vs-blank-vs-zero ambiguity introduced at the storage layer.

### `app_settings`

| Column | Type | Notes |
|---|---|---|
| `key` | `text primary key` | |
| `value` | `text not null` | |
| `updated_at` | `timestamptz not null default now()` | |

Generic key-value table, not Documents-specific, so future single-value global settings reuse it instead of a new table per setting. Seeded with one row: `('warn_days', '30')`. The app layer is responsible for allowing and correctly handling `'0'` (disables the warning window) — this is a sub-plan 2 concern (the read/compute layer), not a schema concern, but the schema must not itself constrain the value away from `0` (e.g. no `check (value::int > 0)`).

## RLS

Mirrors the existing `shipments` role matrix exactly, established in Phase 2:

- `doc_partitions`, `doc_columns`, `doc_rows`: `select` for any authenticated user; `insert`/`update` for `admin` and `user` roles (via `current_user_role()`). Soft-delete is an `update` setting `deleted_at`, so it's permitted at the RLS layer for admin+user — the admin-only restriction on who may actually trigger a delete is enforced in the server action layer, the same split already used for config-list deletes (`deleteConfigValue` checks `hasRole(profile, ['admin'])` before calling into a table whose RLS technically allows `user` too).
- `app_settings`: `select` for any authenticated user; `update` for `admin` only at the RLS layer too, since this is a global business setting (not a per-row worklist item like a shipment or doc row) — no client-side path should let a `user` role change it even before the UI-layer check exists.

## Seed data

Source: the `DOCUMENT_PARTITIONS_SEED` array embedded in `docs/manifest-ledger-poc-reference.html` (around line 235) — the same POC reference file Phase 1's historical shipment migration sourced its data from. It already matches the roadmap's partition/column spec exactly:

| Partition | Columns | Age column | Seed rows |
|---|---|---|---|
| Vehicle Documents | srNo, registrationNo, regDate, fitness, tax, insurance, puc, permit5yr, np1yr, calibration, kl1, explosiveForm9, kl2, chassisNo, vltd, vltdRenewal | `regDate` | 43 |
| DSC | srNo, name, expiryDate | — | 3 |
| Company Insurance | policyName, amount, renewalDate | — | 6 |
| Personal Insurance | srNo, policyHolder, dateOfCommencement, policyNo, planCode, yearsToPay, maturityYears, moneyBack, dateOfRenewal, renewalAmt, sumAssured, agencyCode, company, insuranceType, paymentDetails | — | 11 |
| Fixed Deposits | srNo, bankName, fdNumber, principalAmount, startDate, maturityDate, interestRate, maturityAmount, notes | — | 0 |

`INSERT` statements are generated programmatically from the parsed JS array (a one-off script, not hand-transcribed) to avoid transcription errors across ~63 rows, then appended into the migration file as plain SQL — consistent with how `products` and `loading_party_names` are seeded today via inline `insert into ... values (...)`.

**Data-quality note — imported as-is, not corrected:** the source seed data contains a handful of values that are clearly artifacts of the original spreadsheet (`Book4.xlsx`, per the POC's own comment) rather than real data:

- `permit5yr` / `np1yr` values like `"1931-04-07"`, `"1930-03-20"`, `"1933-04-08"` — pre-1970 sentinel/error dates, almost certainly a broken date formula in the source spreadsheet, not real permit dates.
- `np1yr: "-"` on one row — a literal dash, not a date.
- One Personal Insurance `policyNo` in scientific notation (`"1.40600612524e+19"`) — a spreadsheet float-rounding artifact of an oversized policy number; must be stored as `text` (never cast through a numeric type) since it already exceeds safe-integer precision and JS's own float rendering already corrupted the original digits.

These are imported verbatim, matching what's live in the POC today. Deciding whether/how to correct them is a business data-cleanup call, not something this migration silently papers over.

## Explicitly out of scope for this sub-plan

- Expiry/age status computation and coloring (§7.1/§7.2) — sub-plan 2.
- Documents nav page, partition switcher, generic table rendering — sub-plan 2.
- Add Row / Add Column / Add Partition UI and actions — sub-plan 3.
- Alert banner and nav badge aggregation — sub-plan 4.
- Any query/action helpers (`getDocPartitions`, cell auto-save, etc.) — introduced when the sub-plan that first consumes them lands, per this repo's pattern of extracting shared helpers only once a second consumer exists.
