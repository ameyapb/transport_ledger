# Phase 5 Sub-plan 1: Schema + Shared Option Pools — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add 4 new tables (`statement_of_bills`, `runsheet_bills`, `toll_bills`, `bill_option_pools`) to the existing master migration, apply them to the live Supabase project with role-aware RLS matching the established matrix, and seed `bill_option_pools` with the POC's default dropdown values — pure schema/data groundwork, no application code, no UI.

**Architecture:** One SQL addition, applied twice: once via `mcp__supabase__apply_migration` against the live "Transport Ledger" Supabase project (`mxovnmcpvrmdvfwyqqbg`), and mirrored into the local master migration file `supabase/migrations/0001_phase1_shipments_and_config.sql` (edited in place, per this repo's pre-production single-master-migration policy). `bill_option_pools` uses one table with a `pool_type` discriminator column (not 5 separate tables) since all 5 pools share the same shape (a label plus optional metadata) and are consumed identically by both bill forms. Runsheet and Toll bills reference `statement_of_bills` rows they create via a real foreign key (`statement_of_bills.linked_bill_id` + `linked_bill_type`), replacing the POC's string-ID linking, though the two-way sync logic itself is sub-plan 5's concern — this sub-plan only lays the FK groundwork.

**Tech Stack:** Postgres 17 (Supabase-hosted), Supabase RLS, Supabase MCP tooling (`apply_migration`, `execute_sql`, `list_migrations`, `get_advisors`). No Next.js/TypeScript application code touched in this sub-plan — hand-written row types are deferred to the sub-plan that first queries each table (sub-plan 2 for `statement_of_bills`, sub-plan 3 for `runsheet_bills` + `bill_option_pools`, sub-plan 4 for `toll_bills`), matching the established pattern where every existing table (`shipments`, `doc_partitions`, etc.) got its TypeScript type colocated with the feature that first consumes it — this codebase has no generated `Database` types anywhere to keep in sync.

## Global Constraints

- Single pre-production master migration file — edit `supabase/migrations/0001_phase1_shipments_and_config.sql` in place; do not create a second migration file (per CLAUDE.md "Database Migrations").
- All money fields (`bill_value`, `amt_received`, `total_amount`, `toll_amount`, etc.) use `numeric(12,2)`, matching every existing money column in the file (e.g. `shipments.bill_amount`, `shipments.rate`) — never `float`/`double precision` (per CLAUDE.md "Financial & Ledger Code").
- No magic strings in SQL beyond literal `CHECK` constraint values and role predicates (`'admin'`, `'user'`, `'other'`) — the same class of literal already used throughout the file for `type`/`role` checks, the correct place for them in a schema-only sub-plan with no application-code constant to extract yet.
- Canonical date storage: `billDate`/`loadingDate`/`periodFrom`/`periodTo`/every other date-typed field across all 4 new tables is a native Postgres `date` column, not text — this is the fix for the spec §4.B/§10.12/§12 "DD.MM.YYYY string vs ISO string" bug at the source. Formatting to `DD.MM.YYYY` for display/print is a later sub-plan's concern; storage is `date` from day one.
- `deleted_at timestamptz` soft-delete column on all 4 new tables, following the established pattern (`shipments`, `doc_partitions`, `doc_columns`, `doc_rows`).
- RLS mirrors the existing `shipments`/`doc_*` matrix exactly: `select` for any authenticated user, `insert`+`update` for `admin`+`user`. No `for delete` policy on any of the 4 tables — this codebase has never used hard SQL `delete`; every delete is a soft `update` setting `deleted_at`, consistent with all 8 existing tables in the migration file. (Confirmed against `docs/implementation-roadmap.md` Phase 5 sub-plan 5, which is where role-gated soft-delete *application logic* — not RLS shape — actually lands; this sub-plan's RLS only needs to allow the `update` that soft-delete will later perform.)
- `bill_option_pools` is one shared table (not 5 separate tables) per spec §9's `manifest-runsheet-bill-options-v1` and the decomposition doc's explicit framing ("a shared option-pool table... shared by both bill types").
- Seed `bill_option_pools` with the POC's exact default values (spec §5.2/§5.3): vendor code `11037928`; supplier `SHREE DATTA CARRIERS` with its seeded address; 7 sites (Koyali Terminal, LBP-Trombay, LBP-Mumbai, LBP-Silvassa, LBP-Taloja, Grease Plant Vashi, Ganesh Benzoplast) each with `address` + `hsn_sac` metadata (Koyali Terminal's `hsn_sac` is blank per spec §5.2's explicit note); GSTIN-NA `Not Applicable`; GSTIN `27AAACI1681G1ZP`; place of supply `Maharashtra`.
- This sub-plan is additive only — no existing table, column, or row is modified.
- Every step that touches the live database is followed by a verification query before moving on (matching the precedent in `docs/superpowers/plans/2026-08-14-phase4-subplan1-documents-schema-seed.md`).

---

### Task 1: Add the 4 table definitions to the master migration file

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (append new sections at end of file)

**Interfaces:**
- Consumes: `set_updated_at()` (already defined in the file, reused for the new `updated_at` triggers), `current_user_role()` (already defined, reused for RLS policies).
- Produces: tables `statement_of_bills`, `runsheet_bills`, `toll_bills`, `bill_option_pools`.

- [ ] **Step 1: Append the `bill_option_pools` table**

Append to the end of `supabase/migrations/0001_phase1_shipments_and_config.sql`:

```sql
-- Phase 5 sub-plan 1: Generate Bill schema (statement_of_bills, runsheet_bills, toll_bills, bill_option_pools)
-- (see docs/superpowers/specs/2026-08-18-phase5-generate-bill-decomposition-design.md)

create table bill_option_pools (
  id uuid primary key default gen_random_uuid(),
  pool_type text not null check (pool_type in ('vendor_code', 'supplier', 'site', 'gstin_na', 'gstin', 'place_of_supply')),
  label text not null,
  metadata jsonb not null default '{}',
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index bill_option_pools_pool_type_idx on bill_option_pools (pool_type) where deleted_at is null;
```

The `metadata` column holds per-pool-type extra fields: `site` rows carry `{"address": "...", "hsnSac": "..."}`; `supplier` rows carry `{"address": "..."}`; the other pool types (`vendor_code`, `gstin_na`, `gstin`, `place_of_supply`) are label-only and leave `metadata` at its `'{}'` default.

- [ ] **Step 2: Append the `runsheet_bills` and `toll_bills` tables**

```sql
create table runsheet_bills (
  id uuid primary key default gen_random_uuid(),
  iocl_bill_number text,
  bill_date date,
  vendor_code text,
  bill_no text,
  supplier_name text,
  supplier_address text,
  site_label text,
  site_address text,
  gstin_na text,
  gstin_number text,
  reverse_charge text not null default 'YES' check (reverse_charge in ('YES', 'NO')),
  place_of_supply text,
  period_from date,
  period_to date,
  hsn_sac text,
  line_items jsonb not null default '[]',
  total_amount numeric(12,2) not null default 0,
  amount_in_words text,
  payment_status text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger runsheet_bills_set_updated_at
  before update on runsheet_bills
  for each row
  execute function set_updated_at();

create index runsheet_bills_deleted_at_idx on runsheet_bills (deleted_at);

create table toll_bills (
  id uuid primary key default gen_random_uuid(),
  bill_no text,
  bill_date date,
  vendor_code text,
  supplier_name text,
  supplier_address text,
  site_label text,
  site_address text,
  place_of_supply text,
  gstin_na text,
  gstin_number text,
  reverse_charge text not null default 'YES' check (reverse_charge in ('YES', 'NO')),
  period_from date,
  period_to date,
  hsn_sac text not null default '9965',
  line_items jsonb not null default '[]',
  total_amount numeric(12,2) not null default 0,
  amount_in_words text,
  payment_status text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger toll_bills_set_updated_at
  before update on toll_bills
  for each row
  execute function set_updated_at();

create index toll_bills_deleted_at_idx on toll_bills (deleted_at);
```

`line_items` is `jsonb` on both tables (array of `{id, srNo, description, amount}` for Runsheet, `{id, srNo, challanNo, tankerNo, date, from, destination, lrNo, quantity, tollAmount}` for Toll, per spec §9.3/§9.4) rather than a child table — line items have no independent lifecycle outside their parent bill (never queried, filtered, or referenced on their own across bills), so a normalized child table would add join complexity with no real benefit; this mirrors `doc_rows.values` already using `jsonb` for the same reason (per-row flexible shape, no cross-row querying need). `toll_bills.hsn_sac` defaults to the fixed constant `'9965'` per spec §5.3 ("Default HSN/SAC is a fixed constant, not derived from the site"); `runsheet_bills.hsn_sac` has no default since spec §5.2 derives it from the selected site at the application layer.

- [ ] **Step 3: Append the `statement_of_bills` table**

```sql
create table statement_of_bills (
  id uuid primary key default gen_random_uuid(),
  pmt_status text,
  bill_no text,
  bill_date date,
  loading_date date,
  lr_runsheet_no text,
  tanker_no text,
  from_location text,
  to_location text,
  product text,
  party_name text,
  loaded_qty numeric(12,2),
  unloaded_qty numeric(12,2),
  shortage_qty numeric(12,2),
  rate_rs numeric(12,2),
  bill_value numeric(12,2),
  detention_charges numeric(12,2),
  advance numeric(12,2),
  advance_details text,
  tds_amt numeric(12,2),
  shortage_amt numeric(12,2),
  commission_amt numeric(12,2),
  amount_diff numeric(12,2),
  amt_received numeric(12,2),
  payment_status text,
  payment_details text,
  linked_bill_id uuid,
  linked_bill_type text check (linked_bill_type in ('runsheet', 'toll')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger statement_of_bills_set_updated_at
  before update on statement_of_bills
  for each row
  execute function set_updated_at();

create index statement_of_bills_deleted_at_idx on statement_of_bills (deleted_at);
create index statement_of_bills_linked_bill_idx on statement_of_bills (linked_bill_id) where linked_bill_id is not null;
```

`from`/`to` are renamed `from_location`/`to_location` since `from`/`to` are not reserved words but read poorly as bare column names next to SQL keywords; every other field name maps directly to spec §9.2's snake_case equivalent. `linked_bill_id` is deliberately a plain `uuid` with no foreign-key constraint (not `references runsheet_bills(id)` or `references toll_bills(id)`) because a single column must point at either table depending on `linked_bill_type` — a polymorphic reference can't carry a single FK constraint in Postgres without a check-constraint-plus-trigger scheme that sub-plan 5 (where the linkage is actually wired up and exercised) is better positioned to design deliberately, rather than this schema-only sub-plan guessing at it unused. Both `linked_bill_id` and `linked_bill_type` are nullable so manually-added SoB rows (spec §13 item 6, unlinked rows) have no source bill.

- [ ] **Step 4: Read the full file back to confirm internal consistency**

Read `supabase/migrations/0001_phase1_shipments_and_config.sql` in full and verify: `bill_option_pools`, `runsheet_bills`, `toll_bills`, `statement_of_bills` are each defined with no forward reference to a table/function not yet defined earlier in the file (`set_updated_at()` must appear above all 3 new triggers); no table name, trigger name, or index name introduced here collides with an existing name in the file (`doc_rows_set_updated_at` vs `runsheet_bills_set_updated_at` vs `toll_bills_set_updated_at` vs `statement_of_bills_set_updated_at` — all 4 distinct); every `numeric` column intended to hold money uses `numeric(12,2)` matching `shipments.rate`/`shipments.bill_amount`'s precision.

---

### Task 2: Add RLS policies for the 4 new tables

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (append after Task 1's table definitions)

**Interfaces:**
- Consumes: `current_user_role()` (existing).
- Produces: policies `bill_option_pools_select_authenticated`, `bill_option_pools_insert_update_admin_user`, `runsheet_bills_select_authenticated`, `runsheet_bills_insert_update_admin_user`, `toll_bills_select_authenticated`, `toll_bills_insert_update_admin_user`, `statement_of_bills_select_authenticated`, `statement_of_bills_insert_update_admin_user`.

- [ ] **Step 1: Append RLS for all 4 tables (select: any authenticated; insert/update: admin + user)**

```sql
alter table bill_option_pools enable row level security;

create policy bill_option_pools_select_authenticated on bill_option_pools
  for select
  using (auth.role() = 'authenticated');

create policy bill_option_pools_insert_admin_user on bill_option_pools
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy bill_option_pools_update_admin_user on bill_option_pools
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table runsheet_bills enable row level security;

create policy runsheet_bills_select_authenticated on runsheet_bills
  for select
  using (auth.role() = 'authenticated');

create policy runsheet_bills_insert_admin_user on runsheet_bills
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy runsheet_bills_update_admin_user on runsheet_bills
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table toll_bills enable row level security;

create policy toll_bills_select_authenticated on toll_bills
  for select
  using (auth.role() = 'authenticated');

create policy toll_bills_insert_admin_user on toll_bills
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy toll_bills_update_admin_user on toll_bills
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table statement_of_bills enable row level security;

create policy statement_of_bills_select_authenticated on statement_of_bills
  for select
  using (auth.role() = 'authenticated');

create policy statement_of_bills_insert_admin_user on statement_of_bills
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy statement_of_bills_update_admin_user on statement_of_bills
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));
```

- [ ] **Step 2: Read the appended section back and confirm every policy name is unique across the whole file**

Read `supabase/migrations/0001_phase1_shipments_and_config.sql` in full and confirm no policy name from Step 1 collides with an existing policy name earlier in the file (the existing file uses `<table>_select_authenticated`, `<table>_insert_update_admin_user` or `<table>_insert_admin_user` + `<table>_update_admin_user` — this step's names follow the two-policy `insert`/`update` split already used by `products`/`drivers`/`loading_party_names`, not the combined `insert_update_admin_user` name used by `shipments`/`doc_*` — confirm both naming variants already coexist in the file today so this isn't a new inconsistency).

---

### Task 3: Seed `bill_option_pools` with the POC's default values

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (append after Task 2's RLS policies)

**Interfaces:**
- Consumes: `bill_option_pools` table from Task 1.
- Produces: 11 seed rows in `bill_option_pools` (1 vendor code, 1 supplier, 7 sites, 1 GSTIN-NA, 1 GSTIN — place of supply seeds a 12th row, see Step 1).

- [ ] **Step 1: Append the seed inserts**

```sql
insert into bill_option_pools (pool_type, label, metadata) values
  ('vendor_code', '11037928', '{}'),
  ('supplier', 'SHREE DATTA CARRIERS', '{"address": "SHREE DATTA CARRIERS"}'),
  ('site', 'Koyali Terminal', '{"address": "KOYALI TERMINAL", "hsnSac": ""}'),
  ('site', 'LBP-Trombay', '{"address": "LBP-TROMBAY", "hsnSac": ""}'),
  ('site', 'LBP-Mumbai', '{"address": "LBP-MUMBAI", "hsnSac": ""}'),
  ('site', 'LBP-Silvassa', '{"address": "LBP-SILVASSA", "hsnSac": ""}'),
  ('site', 'LBP-Taloja', '{"address": "LBP-TALOJA", "hsnSac": ""}'),
  ('site', 'Grease Plant Vashi', '{"address": "GREASE PLANT VASHI", "hsnSac": ""}'),
  ('site', 'Ganesh Benzoplast', '{"address": "GANESH BENZOPLAST", "hsnSac": ""}'),
  ('gstin_na', 'Not Applicable', '{}'),
  ('gstin', '27AAACI1681G1ZP', '{}'),
  ('place_of_supply', 'Maharashtra', '{}');
```

Only the `address`/`hsnSac` values are placeholders standing in for the POC's actual multi-line seeded addresses (spec §5.2: "six of the seven have a real multi-line address and an HSN/SAC code; Koyali Terminal... has only a single-line address and no seeded HSN/SAC"). Before running this step, open `docs/manifest-ledger-poc-reference.html` and search for the runsheet options seed object (the same source Phase 4 sub-plan 1 pulled `DOCUMENT_PARTITIONS_SEED` from) to pull each site's exact real address and HSN/SAC text, and the supplier's real seeded address, replacing every placeholder above with the verbatim POC value before this SQL is applied — do not ship the placeholder text into the live database.

- [ ] **Step 2: Read the appended section back and confirm exactly 12 rows, one non-blank `hsnSac` per site except Koyali Terminal**

Read the seed block back and verify: 1 `vendor_code` row, 1 `supplier` row, 7 `site` rows, 1 `gstin_na` row, 1 `gstin` row, 1 `place_of_supply` row (12 total); every `site` row's `metadata->>'hsnSac'` is non-empty except `Koyali Terminal`'s, which is `""` per spec §5.2's explicit note that it "has only a single-line address and no seeded HSN/SAC."

---

### Task 4: Apply the migration to the live Supabase project

**Files:**
- None (MCP tool calls only; no local file changes in this task)

**Interfaces:**
- Consumes: the final SQL content of `supabase/migrations/0001_phase1_shipments_and_config.sql` from Tasks 1-3 (everything appended in this sub-plan).
- Produces: live schema objects and seed rows in project `mxovnmcpvrmdvfwyqqbg`.

- [ ] **Step 1: Apply via MCP**

Call `mcp__supabase__apply_migration` with `project_id: "mxovnmcpvrmdvfwyqqbg"`, `name: "phase5_subplan1_bill_schema_and_option_pools"`, and `query` set to the concatenation of everything appended in Tasks 1-3 (the 4 table definitions, their triggers/indexes, all 4 tables' RLS policies, and the `bill_option_pools` seed inserts).

- [ ] **Step 2: Verify the migration applied cleanly**

Call `mcp__supabase__list_migrations` with `project_id: "mxovnmcpvrmdvfwyqqbg"` and confirm a new entry named `phase5_subplan1_bill_schema_and_option_pools` appears.

- [ ] **Step 3: Verify table structure and row counts**

Call `mcp__supabase__execute_sql` with `project_id: "mxovnmcpvrmdvfwyqqbg"`:

```sql
select
  (select count(*) from statement_of_bills) as sob_rows,
  (select count(*) from runsheet_bills) as runsheet_bills,
  (select count(*) from toll_bills) as toll_bills,
  (select count(*) from bill_option_pools) as option_pool_rows;
```

Expected: `sob_rows = 0`, `runsheet_bills = 0`, `toll_bills = 0`, `option_pool_rows = 12`.

- [ ] **Step 4: Verify `bill_option_pools` seed data by type**

```sql
select pool_type, count(*) from bill_option_pools group by pool_type order by pool_type;
```

Expected: `gstin: 1, gstin_na: 1, place_of_supply: 1, site: 7, supplier: 1, vendor_code: 1`.

```sql
select label, metadata ->> 'hsnSac' as hsn_sac from bill_option_pools where pool_type = 'site' order by label;
```

Expected: `Koyali Terminal` has `hsn_sac = ''` (empty string, not null); the other 6 sites each have a non-empty `hsn_sac`.

- [ ] **Step 5: Verify RLS policies match the design matrix**

```sql
select tablename, policyname, cmd from pg_policies
where schemaname = 'public' and tablename in ('statement_of_bills', 'runsheet_bills', 'toll_bills', 'bill_option_pools')
order by tablename, policyname;
```

Expected: each of the 4 tables has exactly 3 policies (`select`, `insert`, `update`), no `delete` policy on any.

- [ ] **Step 6: Verify column types on the date and money fields**

```sql
select table_name, column_name, data_type, numeric_precision, numeric_scale
from information_schema.columns
where table_schema = 'public'
  and table_name in ('statement_of_bills', 'runsheet_bills', 'toll_bills')
  and (data_type = 'date' or column_name in ('bill_value', 'total_amount', 'amt_received', 'rate_rs'))
order by table_name, column_name;
```

Expected: every date-named column (`bill_date`, `loading_date`, `period_from`, `period_to`) has `data_type = 'date'` (never `text`); every listed money column has `data_type = 'numeric'` with `numeric_precision = 12, numeric_scale = 2`.

- [ ] **Step 7: Check advisors for new issues**

Call `mcp__supabase__get_advisors` with `project_id: "mxovnmcpvrmdvfwyqqbg"` and `type: "security"`. Confirm no new security advisory was introduced (e.g. missing RLS on any of the 4 new tables — all 4 have `enable row level security` from Task 2).

---

### Task 5: Run repo checks, commit, and update the roadmap

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (already edited in Tasks 1-3 — this task just verifies and commits)
- Modify: `docs/implementation-roadmap.md`

**Interfaces:**
- Consumes: Tasks 1-3's local file edits, Task 4's confirmed remote verification output.
- Produces: a committed, remote-matching local migration file; an updated roadmap.

- [ ] **Step 1: Run the existing test suite**

```bash
npm test
```

Expected: all existing tests pass unchanged (no application code was touched in this sub-plan, so this is a regression check).

- [ ] **Step 2: Run typecheck and lint**

```bash
npx tsc --noEmit
npm run lint
```

Expected: both clean, or only the pre-existing unrelated lint errors noted in prior phases (`use-entry-form.ts`, `use-local-storage-state.ts`).

- [ ] **Step 3: Commit the migration**

```bash
git add supabase/migrations/0001_phase1_shipments_and_config.sql
git status
```

Confirm only the migration file is staged.

```bash
git commit -m "$(cat <<'EOF'
feat: add Generate Bill schema (statement_of_bills, runsheet_bills, toll_bills, bill_option_pools)

Adds the 4 Phase 5 tables to the master migration with role-aware RLS
matching the shipments/documents matrix, canonical date-typed columns
(fixes the spec's DD.MM.YYYY-vs-ISO storage bug at the source), and the
POC's seeded option-pool defaults, per the Phase 5 sub-plan 1 decomposition
design.
EOF
)"
```

- [ ] **Step 4: Update the roadmap doc**

In `docs/implementation-roadmap.md`, mark Phase 5 Sub-plan 1's bullet (currently line 167, "**Sub-plan 1 — Schema + shared option pools**") as complete, following the phrasing pattern used for completed sub-plans elsewhere in the roadmap (e.g. line 128's "**Complete**, full test suite passing..."). Note: the 4 tables live in `supabase/migrations/0001_phase1_shipments_and_config.sql`; RLS mirrors the `shipments`/`doc_*` admin+user matrix; date fields are natively `date`-typed from the start (fixes spec §4.B/§10.12 at the source); `bill_option_pools` is seeded with the POC's default vendor code/supplier/7 sites/GSTIN values; link the decomposition design doc (`docs/superpowers/specs/2026-08-18-phase5-generate-bill-decomposition-design.md`).

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Phase 5 sub-plan 1 complete"
```

---

## Self-Review Notes

- **Spec coverage:** `statement_of_bills` table with all 25 spec §9.2 fields (mapped to snake_case, `from`/`to` renamed to `from_location`/`to_location`) ✓ (Task 1 Step 3); `runsheet_bills` table with all spec §9.3 fields ✓ (Task 1 Step 2); `toll_bills` table with all spec §9.4 fields including the fixed `9965` HSN/SAC default (spec §5.3) ✓ (Task 1 Step 2); `bill_option_pools` shared table covering all 5 pool types (vendor codes, suppliers+addresses, sites, GSTIN-NA, GSTIN, place-of-supply) per spec §9's `manifest-runsheet-bill-options-v1` ✓ (Task 1 Step 1); canonical date storage fix (spec §4.B/§10.12/§12) via native `date` columns, not text ✓ (Task 1 Steps 2-3, verified Task 4 Step 6); `deleted_at` soft-delete on all 4 tables ✓ (Task 1); RLS matrix (select any authenticated, insert/update admin+user, no hard delete policy) ✓ (Task 2, verified Task 4 Step 5); real FK groundwork for SoB↔bill linking via `linked_bill_id`/`linked_bill_type` replacing the POC's string-ID linking (spec §9 real-build implication) ✓ (Task 1 Step 3); option-pool seed defaults (spec §5.2/§5.3: vendor code 11037928, supplier SHREE DATTA CARRIERS, 7 sites with Koyali Terminal's blank HSN/SAC, GSTIN-NA/GSTIN/place-of-supply defaults) ✓ (Task 3, verified Task 4 Step 4); money fields as `numeric(12,2)` per CLAUDE.md ✓ (Task 1, verified Task 4 Step 6); single master migration file ✓ (all tasks); remote application via MCP ✓ (Task 4); roadmap updated ✓ (Task 5 Step 4).
- **Placeholder scan:** the seed address/HSN-SAC values in Task 3 Step 1 are explicitly flagged as placeholders with an instruction to replace them from the POC source before applying — this is not a plan placeholder in the "TBD, fill in later" sense; it's a concrete, actionable step (open the named file, find the named object, substitute the named values) with a verification check (Task 3 Step 2, Task 4 Step 4) that would fail if left unreplaced. No other TBD/TODO/"add appropriate X" phrasing appears.
- **Type/name consistency:** table names (`statement_of_bills`, `runsheet_bills`, `toll_bills`, `bill_option_pools`) and their policy/trigger/index names introduced in Tasks 1-3 are reused verbatim in Task 4's verification queries and Task 5's roadmap update — checked for exact match across all three. `linked_bill_type` values (`'runsheet'`, `'toll'`) match the two bill-type tables' identity, consistent with how sub-plan 5 will need to discriminate the polymorphic FK later.
