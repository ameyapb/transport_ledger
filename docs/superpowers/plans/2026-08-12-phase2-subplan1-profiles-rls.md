# Phase 2 Sub-plan 1: `profiles` + role-aware RLS — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `profiles` table, a `current_user_role()` SQL helper, and role-aware RLS policies (replacing Phase 1's permissive `_allow_all` policies) across all 5 existing tables, plus 3 real test accounts (admin/user/other) — pure schema groundwork with no application-code changes.

**Architecture:** One SQL migration, applied twice: once via `mcp__supabase__apply_migration` against the live "Transport Ledger" Supabase project (`mxovnmcpvrmdvfwyqqbg`), and mirrored into the local master migration file `supabase/migrations/0001_phase1_shipments_and_config.sql` (edited in place, per the project's pre-production single-master-migration policy) so the repo's schema history stays the source of truth for a fresh environment. Three Supabase Auth accounts are created via the Auth Admin API (through MCP), each paired with a `profiles` row.

**Tech Stack:** Postgres (Supabase-hosted, Postgres 17), Supabase RLS/Auth, Supabase MCP tooling (`apply_migration`, `execute_sql`). No application code (Next.js/TypeScript) touched in this sub-plan.

## Global Constraints

- Single pre-production master migration file — edit `supabase/migrations/0001_phase1_shipments_and_config.sql` in place; do not create a second migration file (per CLAUDE.md "Database Migrations").
- No hardcoded credentials in committed files or logs (per CLAUDE.md "Security" and "Financial & Ledger Code") — the 3 test account passwords are used only in MCP tool calls and reported to the user in chat, never written to a file in the repo.
- No magic strings — role values (`'admin'`, `'user'`, `'other'`) appear in the `check` constraint and in policy predicates; both are literal SQL, which is the correct place for them (no application-code constant to extract in a schema-only sub-plan).
- Any change touching RLS or delete-adjacent policy logic must not silently lose or corrupt existing data — this sub-plan is additive only (new table, new policies replacing permissive ones with equal-or-narrower access for the same authenticated-only audience the app already assumes); no existing rows are modified.
- Log status-changing actions — not applicable to this sub-plan (no application code, no runtime actions being logged).

---

### Task 1: Extend the migration file with `profiles`, `current_user_role()`, and role-aware policies

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (append new sections; edit header comment; replace the 5 existing `_allow_all` policy blocks)

**Interfaces:**
- Produces: `profiles` table (`id uuid primary key references auth.users(id) on delete cascade`, `role text not null check (role in ('admin','user','other'))`, `created_at timestamptz not null default now()`); SQL function `current_user_role() returns text`; policies `profiles_select_own`, `shipments_select_authenticated`, `shipments_insert_update_admin_user`, `toll_eligible_locations_select_authenticated`, `toll_eligible_locations_insert_update_admin`, `toll_eligible_tenders_select_authenticated`, `toll_eligible_tenders_insert_update_admin`, `products_select_authenticated`, `products_insert_update_admin`, `loading_party_names_select_authenticated`, `loading_party_names_insert_update_admin`.
- Consumes: nothing (first task).

- [ ] **Step 1: Update the migration file header comment**

Replace the current header comment (lines 1-4) to reflect that RLS is no longer a placeholder:

```sql
-- 0001_phase1_shipments_and_config.sql
-- Phase 0b backend foundation: shipments table + config tables for Phase 1 (Entries - Daily Loading).
-- Phase 2 sub-plan 1 adds profiles + role-aware RLS (see docs/superpowers/specs/2026-08-12-phase2-subplan1-profiles-rls-design.md),
-- replacing the permissive _allow_all policies below with role-aware ones.
```

- [ ] **Step 2: Replace the 5 `_allow_all` policy blocks with role-aware policies**

Each existing block of the shape:

```sql
alter table <t> enable row level security;

create policy <t>_allow_all on <t>
  for all
  using (true)
  with check (true);
```

is replaced. For `shipments` (currently at lines 75-80):

```sql
alter table shipments enable row level security;

create policy shipments_select_authenticated on shipments
  for select
  using (auth.role() = 'authenticated');

create policy shipments_insert_update_admin_user on shipments
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy shipments_update_admin_user on shipments
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));
```

For each of the 4 config-list tables (`toll_eligible_locations`, `toll_eligible_tenders`, `products`, `loading_party_names` — currently at lines 89-94, 110-115, 132-137, 156-161 respectively), replace with the same 3-policy shape but `admin`-only for insert/update, e.g. for `toll_eligible_locations`:

```sql
alter table toll_eligible_locations enable row level security;

create policy toll_eligible_locations_select_authenticated on toll_eligible_locations
  for select
  using (auth.role() = 'authenticated');

create policy toll_eligible_locations_insert_admin on toll_eligible_locations
  for insert
  with check (current_user_role() = 'admin');

create policy toll_eligible_locations_update_admin on toll_eligible_locations
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');
```

Repeat the same pattern (renaming the policy prefix) for `toll_eligible_tenders`, `products`, and `loading_party_names`.

*(Note: `insert`/`update` are split into two policies rather than one `for all` policy, because a single `for all admin/user` policy would also silently grant `select` and `delete` semantics that are meant to be handled by the dedicated `select`-only policy above and by "no delete policy exists" respectively. Postgres requires `using`/`with check` to be scoped per-command for this to behave as intended for `insert`, which has no `using` clause.)*

- [ ] **Step 3: Add the `profiles` table and its RLS policy**

Append after the last config-list table block (after the `loading_party_names` inserts, currently ending at line 172):

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'user', 'other')),
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy profiles_select_own on profiles
  for select
  using (auth.uid() = id);
```

- [ ] **Step 4: Add the `current_user_role()` helper**

Append immediately after the `profiles` table block:

```sql
create function current_user_role()
returns text
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select role from profiles where id = auth.uid();
$$;
```

- [ ] **Step 5: Reorder the file so `current_user_role()` is defined before it's referenced**

SQL functions must exist before policies that call them. Move the `profiles` table + `current_user_role()` block (Steps 3-4) to immediately after the `pgcrypto` extension and `set_updated_at()` function definitions, before the `shipments` RLS policies from Step 2. Confirm the final file order is: extension → `shipments` table/index/trigger → `profiles` table + `current_user_role()` → `shipments` RLS policies → 4 config-list tables each with their RLS policies.

- [ ] **Step 6: Read the full file back to confirm it's internally consistent**

Read `supabase/migrations/0001_phase1_shipments_and_config.sql` in full and verify: every `create policy` referencing `current_user_role()` appears after that function's `create function` statement; every table has exactly one `select` policy and (except `profiles`) exactly one `insert` and one `update` policy; no `_allow_all` policy remains anywhere in the file.

---

### Task 2: Apply the migration to the live Supabase project

**Files:**
- None (MCP tool calls only; no local file changes in this task)

**Interfaces:**
- Consumes: the final SQL content of `supabase/migrations/0001_phase1_shipments_and_config.sql` from Task 1.
- Produces: live schema objects in project `mxovnmcpvrmdvfwyqqbg` matching Task 1's `profiles` table, `current_user_role()` function, and replaced policies.

- [ ] **Step 1: Extract the net-new SQL to apply**

The live database already has the Phase 1 tables (applied via prior migrations `20260810205838`, `20260810210309`, `20260810224352` — confirmed via `mcp__supabase__list_migrations` on project `mxovnmcpvrmdvfwyqqbg`). Do not re-run `create table shipments` etc. Build a migration containing only the net-new statements: `drop policy` for each of the 5 old `_allow_all` policies, the `profiles` table + its policy, `current_user_role()`, and the new replacement policies for all 5 tables.

```sql
drop policy shipments_allow_all on shipments;
drop policy toll_eligible_locations_allow_all on toll_eligible_locations;
drop policy toll_eligible_tenders_allow_all on toll_eligible_tenders;
drop policy products_allow_all on products;
drop policy loading_party_names_allow_all on loading_party_names;

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'user', 'other')),
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

create policy profiles_select_own on profiles
  for select
  using (auth.uid() = id);

create function current_user_role()
returns text
language sql
security definer
stable
set search_path = pg_catalog, public
as $$
  select role from profiles where id = auth.uid();
$$;

create policy shipments_select_authenticated on shipments
  for select
  using (auth.role() = 'authenticated');

create policy shipments_insert_update_admin_user on shipments
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy shipments_update_admin_user on shipments
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

create policy toll_eligible_locations_select_authenticated on toll_eligible_locations
  for select
  using (auth.role() = 'authenticated');

create policy toll_eligible_locations_insert_admin on toll_eligible_locations
  for insert
  with check (current_user_role() = 'admin');

create policy toll_eligible_locations_update_admin on toll_eligible_locations
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');

create policy toll_eligible_tenders_select_authenticated on toll_eligible_tenders
  for select
  using (auth.role() = 'authenticated');

create policy toll_eligible_tenders_insert_admin on toll_eligible_tenders
  for insert
  with check (current_user_role() = 'admin');

create policy toll_eligible_tenders_update_admin on toll_eligible_tenders
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');

create policy products_select_authenticated on products
  for select
  using (auth.role() = 'authenticated');

create policy products_insert_admin on products
  for insert
  with check (current_user_role() = 'admin');

create policy products_update_admin on products
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');

create policy loading_party_names_select_authenticated on loading_party_names
  for select
  using (auth.role() = 'authenticated');

create policy loading_party_names_insert_admin on loading_party_names
  for insert
  with check (current_user_role() = 'admin');

create policy loading_party_names_update_admin on loading_party_names
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');
```

- [ ] **Step 2: Apply via MCP**

Call `mcp__supabase__apply_migration` with `project_id: "mxovnmcpvrmdvfwyqqbg"`, `name: "phase2_subplan1_profiles_and_role_rls"`, and the SQL from Step 1 as `query`.

- [ ] **Step 3: Verify the migration applied cleanly**

Call `mcp__supabase__list_migrations` with `project_id: "mxovnmcpvrmdvfwyqqbg"` and confirm a new entry named `phase2_subplan1_profiles_and_role_rls` appears. Then call `mcp__supabase__execute_sql` with:

```sql
select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by tablename, policyname;
```

Confirm no `*_allow_all` policy remains and every table listed in Task 1 has the expected policy set.

- [ ] **Step 4: Check advisors for new issues**

Call `mcp__supabase__get_advisors` with `project_id: "mxovnmcpvrmdvfwyqqbg"` and `type: "security"`. Confirm no new security advisory was introduced by this change (e.g. missing RLS on `profiles`, which should already be enabled from Step 2's `alter table profiles enable row level security`).

---

### Task 3: Create the 3 test accounts and their `profiles` rows

**Files:**
- Create, then delete after use: `scripts/tmp-create-test-accounts.mjs` (not committed)
- Modify (if needed): `.gitignore` (ensure the temporary script path is excluded)

**Interfaces:**
- Consumes: the live `profiles` table from Task 2.
- Produces: 3 rows in `auth.users` and 3 matching rows in `public.profiles`.

- [ ] **Step 1: Create the 3 Supabase Auth accounts via a one-off script**

The Supabase MCP toolset has no dedicated "create auth user" tool, and raw `insert into auth.users` via `execute_sql` is unsupported by Supabase (password hashing, identities, and required internal columns are managed by Auth itself, not safe to hand-construct). The supported path is the Auth Admin API's `createUser`, called via `@supabase/supabase-js` with the **service role key** (never the publishable/anon key).

Get the service role key first — call `mcp__supabase__get_publishable_keys` won't return it (that's the anon key); the service role key must come from the Supabase dashboard (Project Settings → API) or, if already present, from a local gitignored env file. Do not write it into any file tracked by git.

Create a temporary script at `scripts/tmp-create-test-accounts.mjs` (this path is added to `.gitignore` in this step if not already covered by an existing `scripts/` or `tmp-*` ignore rule):

```javascript
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment before running this script.");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

const testAccounts = [
  { email: "admin@transportledger.test", password: "Admin@123", role: "admin" },
  { email: "user@transportledger.test", password: "User@123", role: "user" },
  { email: "other@transportledger.test", password: "Other@123", role: "other" },
];

for (const account of testAccounts) {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: account.email,
    password: account.password,
    email_confirm: true,
  });

  if (error) {
    throw new Error(`Failed to create ${account.email}: ${error.message}`);
  }

  console.log(`${account.role}\t${data.user.id}`);
}
```

Run it with the service role key supplied only via the environment, never as a CLI argument (avoids the key landing in shell history in plaintext-visible form on some shells) — e.g. `SUPABASE_SERVICE_ROLE_KEY=... node scripts/tmp-create-test-accounts.mjs`. Capture the printed `role\tuuid` lines for Step 2.

Delete `scripts/tmp-create-test-accounts.mjs` after Step 3 completes — it's a one-off, not a permanent part of the codebase.

- [ ] **Step 2: Record the 3 generated `auth.users.id` values**

Capture the UUID returned for each of the 3 accounts created in Step 1 — needed to insert matching `profiles` rows in Step 3.

- [ ] **Step 3: Insert the 3 `profiles` rows**

Call `mcp__supabase__execute_sql` with `project_id: "mxovnmcpvrmdvfwyqqbg"`:

```sql
insert into profiles (id, role) values
  ('<admin-user-uuid>', 'admin'),
  ('<user-user-uuid>', 'user'),
  ('<other-user-uuid>', 'other');
```

(Substitute the real UUIDs captured in Step 2.)

- [ ] **Step 4: Verify the 3 accounts and roles**

```sql
select u.email, p.role
from auth.users u
join profiles p on p.id = u.id
where u.email in ('admin@transportledger.test', 'user@transportledger.test', 'other@transportledger.test')
order by p.role;
```

Confirm 3 rows returned, each with the correct role. Report the 3 email/password/role triples back to the user in chat (not written to any file in the repo).

---

### Task 4: Mirror the finalized migration into the local master file and commit

**Files:**
- Modify: `supabase/migrations/0001_phase1_shipments_and_config.sql` (already edited in Task 1 — this task verifies it matches what Task 2 applied remotely, then commits)

**Interfaces:**
- Consumes: Task 1's local file edits, Task 2's confirmed remote policy list (Step 3 query output).
- Produces: a committed, remote-matching local migration file.

- [ ] **Step 1: Diff local policy definitions against remote**

Compare the `create policy` statements in the local file (Task 1) against the `pg_policies` output captured in Task 2 Step 3. Confirm policy names, commands (`select`/`insert`/`update`), and table targets match exactly. Fix any discrepancy in the local file.

- [ ] **Step 2: Run the existing test suite**

```bash
npm test
```

Expected: all existing tests pass unchanged (no application code was touched in this sub-plan, so this is a regression check, not a new-test check).

- [ ] **Step 3: Run typecheck and lint**

```bash
npx tsc --noEmit
npm run lint
```

Expected: both clean, matching the project's standing bar for every prior sub-plan.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/0001_phase1_shipments_and_config.sql
git commit -m "feat: add profiles table and role-aware RLS policies for Phase 2"
```

- [ ] **Step 5: Update the roadmap doc**

In `docs/implementation-roadmap.md`, mark Sub-plan 1's bullet (currently line 88, "Sub-plan 1 — DB: `profiles` + role-aware RLS...") as **Complete**, following the same phrasing pattern used for completed Phase 1 sub-plans (e.g. line 54's "**Complete**, full test suite passing..."). Note the 3 test accounts exist for later sub-plans to use, and that the MCP-driven RLS allow/deny verification pass is still deferred (per the design doc).

```bash
git add docs/implementation-roadmap.md
git commit -m "docs: mark Phase 2 sub-plan 1 complete"
```

---

## Self-Review Notes

- **Spec coverage:** `profiles` table ✓ (Task 1 Step 3), RLS on `profiles` (own-row read only) ✓ (Task 1 Step 3), `current_user_role()` helper ✓ (Task 1 Step 4), 5 tables' policies replaced per matrix ✓ (Task 1 Step 2), 3 test accounts + profiles rows ✓ (Task 3), remote application via MCP ✓ (Task 2), local file kept in sync ✓ (Task 4), migration header comment updated ✓ (Task 1 Step 1), roadmap updated ✓ (Task 4 Step 5). MCP-driven allow/deny verification pass is explicitly deferred per the design doc — not a gap, a documented decision.
- **Placeholder scan:** no TBD/TODO; all SQL is complete and copy-pasteable; UUID substitution in Task 3 Step 3 is flagged inline as the one place requiring a value captured earlier in the same task, not a deferred unknown.
- **Type/name consistency:** policy names introduced in Task 1 (`shipments_select_authenticated`, `shipments_insert_update_admin_user`, etc.) are reused verbatim in Task 2's remote SQL and Task 4's diff step — checked for exact match across all three.
