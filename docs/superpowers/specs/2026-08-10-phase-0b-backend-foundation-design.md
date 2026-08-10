# Phase 0b — Backend Foundation — Design

**Date:** 2026-08-10
**Roadmap reference:** [implementation-roadmap.md](../../implementation-roadmap.md), Phase 0 → 0b.
**Spec references:** [manifest-ledger-spec.md](../../manifest-ledger-spec.md) §4.A.3, §4.A.4, §8, §9.1, §10.1, §10.2, §13 items 3 & 5.

## Goal

Stand up the Supabase (Postgres) backend and wire it into the Next.js app, scoped to exactly what Phase 1 (Entries — Daily Loading) needs. No speculative tables for bills, Statement of Bills, or Documents — those are designed in their own phases.

## Supabase project

Use the existing "Transport Ledger" project (`mxovnmcpvrmdvfwyqqbg`, org `hbjumqsbvgxrjnhuutja`, region `eu-west-1`, status `ACTIVE_HEALTHY`). Confirmed empty (`public` schema has zero tables) via `list_tables`. No new project creation needed.

## Tables

### `shipments`

One row per truck trip, per spec §9.1. Columns (snake_case, mapped 1:1 from the POC's camelCase field list):

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK, default `gen_random_uuid()` | |
| `company_name` | `text` | SDC / SGC / SSL |
| `date_of_loading` | `date` | |
| `vehicle_no` | `text` | |
| `shipment_no` | `text` | Uniqueness enforced by partial index, see below |
| `lr_no` | `text` | |
| `driver_name` | `text` | |
| `license_no` | `text` | |
| `loaded_from` | `text` | |
| `loaded_to` | `text` | |
| `product` | `text` | Free text, not a locked enum (spec §13 item 5) |
| `loading_refinery` | `text` | |
| `loading_party_name` | `text` | |
| `vehicle_qnt` | `numeric(12,2)` | |
| `vehicle_qnt_unit` | `text` | `KL` or `MT` |
| `rtkm` | `numeric(12,2)` | |
| `rate` | `numeric(12,2)` | |
| `bill_amount` | `numeric(12,2)` **GENERATED ALWAYS AS STORED** | `vehicle_qnt * rate * rtkm` if `rtkm > 0`, else `vehicle_qnt * rate` (spec §10.1). Hard read-only — fixes §4.A.3 Group 3 bug at the DB layer. |
| `short_qty` | `numeric(12,2)` | |
| `shortage_rate` | `numeric(12,2)` | |
| `short_amount` | `numeric(12,2)` **GENERATED ALWAYS AS STORED** | `short_qty * shortage_rate` (spec §10.2). Same hard read-only fix. |
| `challan_status` | `text` | Pending / Received by WhatsApp / Received by Email / Hard Copy Received |
| `toll_status` | `text` | Free text |
| `toll_amount` | `numeric(12,2)` | |
| `toll_payment_status` | `text` | Payment Pending / Partial Paid / Payment Received |
| `cash_toll` | `numeric(12,2)` | |
| `toll_short` | `numeric(12,2)` | |
| `payment_status` | `text` | Payment Pending / Partial Paid / Payment Received / Toll Reimbursement Pending |
| `payment_recd` | `numeric(12,2)` | |
| `payment_details` | `text` | |
| `runsheet_payment_details` | `text` | |
| `entered_by` | `text` | |
| `license_pending` | `boolean` default `false` | |
| `deleted_at` | `timestamptz`, nullable, indexed | Soft-delete |
| `created_at` | `timestamptz` default `now()` | |
| `updated_at` | `timestamptz` default `now()`, maintained by trigger | |

**Uniqueness (spec §4.A.4 step 2 fix):** partial unique index on `lower(trim(shipment_no))` `WHERE deleted_at IS NULL`. Enforces "no two active shipments share a Shipment No., case-insensitive, whitespace-trimmed" at the DB layer — matches the known-bug fix, and naturally frees up a shipment number for reuse once the row is soft-deleted.

**Money precision:** all amount/quantity columns are `numeric(12,2)`, never floats, per CLAUDE.md's financial-code rule.

### Config tables (replacing hardcoded arrays — roadmap Phase 1 bullet, spec §13 items 3 & 5)

Three small, separate tables rather than one generic "config" table with a discriminator column — different domains, different admin screens, avoids a mixed-type anti-pattern:

- **`toll_eligible_locations`** (`id uuid` PK, `value text`, `deleted_at timestamptz`, `created_at timestamptz`) — seeds the 5 `loadedFrom` values from spec §4.A.3 (`IOCL TROMBAY`, `IOCL SILVASSA`, `IOCL SILVASA`, `IOCL TALOJA`, `IOCL MUMBAI`).
- **`toll_eligible_tenders`** (same shape) — seeds the 6 `loadingPartyName` values (`BPCL SP2 SGC`, `BPCL Mumbai ATF SDC`, `BPCL SDC ATF Bina`, `BPCL SSL ATF Bina`, `BPCL SSL FO LDO Black Oil`, `IOCL Trombay Tender`).
- **`products`** (same shape) — seeds the 7 suggested products (Petrol, Diesel, LPG, Kerosene, Crude Oil, Naphtha, Furnace Oil). Stays advisory/free-text on the `shipments.product` column — not a locked enum, per spec §13 item 5.

These tables back Phase 1's toll-applicability check and product autocomplete; the actual UI for editing them is built in Phase 1, not here.

## Cross-cutting conventions (established now, reused by every later phase)

- Every table: `id uuid default gen_random_uuid()` PK, `created_at timestamptz default now()`, `deleted_at timestamptz` nullable (soft-delete pattern).
- Shared trigger function `set_updated_at()` (sets `NEW.updated_at = now()`), attached to `shipments`. Config tables are small and admin-only — skip `updated_at` there (YAGNI).
- RLS enabled on every table, with a permissive `USING (true)` / `WITH CHECK (true)` policy for all operations, since no Supabase Auth session exists until Phase 6. Migration includes a comment flagging this as temporary, tightened in Phase 6.

## PIN-gated delete

- `DELETE_PIN` stored as an env var (`.env.local` locally, gitignored; Vercel project env var in prod) — never hardcoded, per CLAUDE.md.
- A Next.js Server Action (e.g. `deleteShipment(id: string, pin: string)`) compares the submitted PIN against `process.env.DELETE_PIN` server-side before writing. On match, sets `deleted_at = now()` on the target row via Supabase.
- Because RLS is permissive at this phase, the PIN check — not RLS — is the actual authorization gate. This is explicitly a placeholder matching the POC's spirit (simple shared PIN) but server-checked instead of hardcoded client-side, per the roadmap's auth policy. Phase 6 replaces this with real per-role auth.
- Status-changing actions log enough context to reconstruct what happened (per CLAUDE.md) — the delete action logs `{ shipmentId, action: 'delete', timestamp }` server-side (e.g. via `console.log` or a lightweight audit table if one already exists by then; no new audit infrastructure is introduced speculatively in this phase).

## Supabase client wiring

- `src/lib/supabase/client.ts` — browser client factory using `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`, for Client Components.
- `src/lib/supabase/server.ts` — server client factory (also anon key at this phase, since RLS is permissive; the service-role key is not introduced until a concrete future need requires bypassing RLS), for Server Components and Server Actions.
- Env vars required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DELETE_PIN`. Set in `.env.local` (gitignored, already covered by the existing `.env*` gitignore rule) and mirrored into Vercel project settings.
- `@supabase/supabase-js` and `@supabase/ssr` are the standard Supabase client libraries for Next.js App Router — will be added as dependencies (asking first, per CLAUDE.md's no-new-dependency-without-asking rule, during plan execution).

## Explicitly deferred to later phases

No `statement_of_bills`, `runsheet_bills`, `toll_bills`, `doc_partitions`, unified trash view, or auth/role tables in this phase — those are designed and built in Phases 3, 4, 5, and 6 respectively, per the roadmap.

## Testing

- A migration-level smoke test (or manual verification via `list_tables` / `execute_sql`) confirming: all tables exist with expected columns, the partial unique index rejects a duplicate active `shipment_no` but allows reuse after soft-delete, and `bill_amount`/`short_amount` compute correctly and reject direct writes.
- A unit test for the `deleteShipment` server action covering: wrong PIN rejected, correct PIN soft-deletes (sets `deleted_at`, row disappears from an active-only query).
