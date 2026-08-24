-- 0001_phase1_shipments_and_config.sql
-- Phase 0b backend foundation: shipments table + config tables for Phase 1 (Entries - Daily Loading).
-- Phase 2 sub-plan 1 adds profiles + role-aware RLS (see docs/superpowers/specs/2026-08-12-phase2-subplan1-profiles-rls-design.md),
-- replacing the permissive _allow_all policies below with role-aware ones.

create extension if not exists pgcrypto;

create table shipments (
  id uuid primary key default gen_random_uuid(),
  company_name text,
  date_of_loading date,
  vehicle_no text,
  shipment_no text,
  lr_no text,
  driver_name text,
  license_no text,
  loaded_from text,
  loaded_to text,
  product text,
  loading_refinery text,
  loading_party_name text,
  vehicle_qnt numeric(12,2),
  vehicle_qnt_unit text,
  rtkm numeric(12,2),
  rate numeric(12,2),
  bill_amount numeric(12,2) generated always as (
    case
      when coalesce(rtkm, 0) > 0 then coalesce(vehicle_qnt, 0) * coalesce(rate, 0) * rtkm
      else coalesce(vehicle_qnt, 0) * coalesce(rate, 0)
    end
  ) stored,
  short_qty numeric(12,2),
  shortage_rate numeric(12,2),
  short_amount numeric(12,2) generated always as (coalesce(short_qty, 0) * coalesce(shortage_rate, 0)) stored,
  challan_status text,
  toll_status text,
  toll_amount numeric(12,2),
  toll_payment_status text,
  cash_toll numeric(12,2),
  cash_toll_received numeric(12,2),
  toll_amount_received_from_company numeric(12,2),
  toll_short numeric(12,2) generated always as (coalesce(cash_toll, 0) - coalesce(cash_toll_received, 0)) stored,
  payment_status text,
  payment_recd numeric(12,2),
  payment_details text,
  runsheet_payment_details text,
  entered_by text,
  license_pending boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index shipments_shipment_no_active_unique_idx
  on shipments (lower(trim(shipment_no)))
  where deleted_at is null;

create index shipments_deleted_at_idx on shipments (deleted_at);

create function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter function set_updated_at() set search_path = pg_catalog, public;

create trigger shipments_set_updated_at
  before update on shipments
  for each row
  execute function set_updated_at();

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

-- Phase 4 sub-plan 2: race-free jsonb merge for doc_rows.values cell writes
-- (see docs/superpowers/specs/2026-08-15-phase4-subplan2-documents-table-design.md)
create function set_doc_row_value(p_row_id uuid, p_key text, p_value text)
returns void
language sql
set search_path = pg_catalog, public
as $$
  update doc_rows set values = values || jsonb_build_object(p_key, p_value) where id = p_row_id;
$$;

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

create table products (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table products enable row level security;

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

insert into products (value) values
  ('Petrol'),
  ('Diesel'),
  ('LPG'),
  ('Kerosene'),
  ('Crude Oil'),
  ('Naphtha'),
  ('Furnace Oil');

create table drivers (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table drivers enable row level security;

create policy drivers_select_authenticated on drivers
  for select
  using (auth.role() = 'authenticated');

create policy drivers_insert_admin on drivers
  for insert
  with check (current_user_role() = 'admin');

create policy drivers_update_admin on drivers
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');

create table loading_party_names (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  is_custom boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table loading_party_names enable row level security;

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

insert into loading_party_names (value) values
  ('BPCL SP1 Tender SDC'),
  ('BPCL SP2 SGC'),
  ('BPCL Mumbai ATF SDC'),
  ('BPCL SDC ATF Bina'),
  ('BPCL SSL ATF Bina'),
  ('BPCL SSL FO LDO Black Oil'),
  ('IOCL Trombay Tender'),
  ('BPCL Lube Oil Mumbai'),
  ('IOCL Solapur MS HSD');

-- Phase 4 sub-plan 1: Documents schema + seed data
-- (see docs/superpowers/specs/2026-08-14-phase4-subplan1-documents-schema-seed-design.md)

create table doc_partitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null,
  age_column text,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create table doc_columns (
  id uuid primary key default gen_random_uuid(),
  partition_id uuid not null references doc_partitions(id),
  key text not null,
  label text not null,
  type text not null check (type in ('text', 'number', 'date')),
  sort_order int not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index doc_columns_partition_key_active_unique_idx
  on doc_columns (partition_id, key)
  where deleted_at is null;

create table doc_rows (
  id uuid primary key default gen_random_uuid(),
  partition_id uuid not null references doc_partitions(id),
  values jsonb not null default '{}',
  ignore_age boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger doc_rows_set_updated_at
  before update on doc_rows
  for each row
  execute function set_updated_at();

create table app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table doc_partitions enable row level security;

create policy doc_partitions_select_authenticated on doc_partitions
  for select
  using (auth.role() = 'authenticated');

create policy doc_partitions_insert_update_admin_user on doc_partitions
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy doc_partitions_update_admin_user on doc_partitions
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table doc_columns enable row level security;

create policy doc_columns_select_authenticated on doc_columns
  for select
  using (auth.role() = 'authenticated');

create policy doc_columns_insert_update_admin_user on doc_columns
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy doc_columns_update_admin_user on doc_columns
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table doc_rows enable row level security;

create policy doc_rows_select_authenticated on doc_rows
  for select
  using (auth.role() = 'authenticated');

create policy doc_rows_insert_update_admin_user on doc_rows
  for insert
  with check (current_user_role() in ('admin', 'user'));

create policy doc_rows_update_admin_user on doc_rows
  for update
  using (current_user_role() in ('admin', 'user'))
  with check (current_user_role() in ('admin', 'user'));

alter table app_settings enable row level security;

create policy app_settings_select_authenticated on app_settings
  for select
  using (auth.role() = 'authenticated');

create policy app_settings_update_admin on app_settings
  for update
  using (current_user_role() = 'admin')
  with check (current_user_role() = 'admin');

insert into app_settings (key, value) values
  ('warn_days', '30');

-- Phase 4 sub-plan 1 seed data, generated from DOCUMENT_PARTITIONS_SEED in docs/manifest-ledger-poc-reference.html
-- Generated by scripts/tmp-generate-doc-seed-sql.mjs (one-off script, not committed).

insert into doc_partitions (id, name, sort_order, age_column) values (gen_random_uuid(), 'Vehicle Documents', 1, 'regDate');
insert into doc_partitions (id, name, sort_order, age_column) values (gen_random_uuid(), 'DSC', 2, null);
insert into doc_partitions (id, name, sort_order, age_column) values (gen_random_uuid(), 'Company Insurance', 3, null);
insert into doc_partitions (id, name, sort_order, age_column) values (gen_random_uuid(), 'Personal Insurance', 4, null);
insert into doc_partitions (id, name, sort_order, age_column) values (gen_random_uuid(), 'Fixed Deposits', 5, null);

-- Columns and rows reference their partition by name lookup (avoids hardcoding generated UUIDs).

insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'srNo', 'SR', 'text', 1 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'registrationNo', 'Registration No', 'text', 2 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'regDate', 'Reg. Date / Age', 'date', 3 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'fitness', 'Fitness', 'date', 4 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'tax', 'Tax', 'date', 5 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'insurance', 'Insurance', 'date', 6 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'puc', 'PUC', 'date', 7 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'permit5yr', 'Permit (5yr)', 'date', 8 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'np1yr', 'NP (1yr)', 'date', 9 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'calibration', 'Calibration', 'date', 10 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'kl1', 'KL', 'number', 11 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'explosiveForm9', 'Explosive (Form 9)', 'date', 12 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'kl2', 'KL', 'number', 13 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'chassisNo', 'Chassis No', 'text', 14 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'vltd', 'VLTD', 'text', 15 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'vltdRenewal', 'VLTD Renewal', 'date', 16 from doc_partitions where name = 'Vehicle Documents';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'srNo', 'SR', 'text', 1 from doc_partitions where name = 'DSC';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'name', 'DSC / Tender Name', 'text', 2 from doc_partitions where name = 'DSC';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'expiryDate', 'Expiry Date', 'date', 3 from doc_partitions where name = 'DSC';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'policyName', 'Policy', 'text', 1 from doc_partitions where name = 'Company Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'amount', 'Amount', 'number', 2 from doc_partitions where name = 'Company Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'renewalDate', 'Renewal Date', 'date', 3 from doc_partitions where name = 'Company Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'srNo', 'SR', 'text', 1 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'policyHolder', 'Policy Holder', 'text', 2 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'dateOfCommencement', 'Commencement', 'date', 3 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'policyNo', 'Policy No', 'text', 4 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'planCode', 'Plan Code', 'text', 5 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'yearsToPay', 'Years to Pay', 'text', 6 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'maturityYears', 'Maturity Years', 'text', 7 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'moneyBack', 'Money Back', 'text', 8 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'dateOfRenewal', 'Renewal Date', 'date', 9 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'renewalAmt', 'Renewal Amt', 'number', 10 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'sumAssured', 'Sum Assured', 'number', 11 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'agencyCode', 'Agency Code', 'text', 12 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'company', 'Company', 'text', 13 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'insuranceType', 'Insurance Type', 'text', 14 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'paymentDetails', 'Payment Details', 'text', 15 from doc_partitions where name = 'Personal Insurance';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'srNo', 'SR', 'text', 1 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'bankName', 'Bank Name', 'text', 2 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'fdNumber', 'FD Number', 'text', 3 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'principalAmount', 'Principal Amount', 'number', 4 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'startDate', 'Start Date', 'date', 5 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'maturityDate', 'Maturity Date', 'date', 6 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'interestRate', 'Interest Rate %', 'text', 7 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'maturityAmount', 'Maturity Amount', 'number', 8 from doc_partitions where name = 'Fixed Deposits';
insert into doc_columns (id, partition_id, key, label, type, sort_order) select gen_random_uuid(), id, 'notes', 'Notes', 'text', 9 from doc_partitions where name = 'Fixed Deposits';

insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"1","registrationNo":"MH46CU0071","regDate":"2024-09-30","fitness":"2026-09-23","tax":"2025-11-30","insurance":"2027-06-25","puc":"2025-09-29","permit5yr":"2029-10-03","np1yr":"2026-10-03","calibration":"2026-10-15","kl1":"28","explosiveForm9":"2027-11-03","kl2":"29","chassisNo":"19253","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"2","registrationNo":"MH04LY5833","regDate":"2024-07-15","fitness":"2028-07-07","tax":"2026-08-31","insurance":"2027-06-24","puc":"2025-08-08","permit5yr":"2029-08-06","np1yr":"2026-08-06","calibration":"2026-08-24","kl1":"29","explosiveForm9":"2027-09-01","kl2":"29","chassisNo":"16038","vltd":"TATA MOTORS","vltdRenewal":"2028-08-22"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"3","registrationNo":"MH04LY5834","regDate":"2024-07-15","fitness":"2028-07-07","tax":"2026-08-31","insurance":"2027-06-24","puc":"2025-11-14","permit5yr":"2029-08-06","np1yr":"2026-08-06","calibration":"2027-04-26","kl1":"28","explosiveForm9":"2027-09-16","kl2":"29","chassisNo":"16223","vltd":"TATA MOTORS","vltdRenewal":"2028-07-22"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"1","name":"SSL DSC  TENDER","expiryDate":"2028-07-22"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"2","name":"SDC DSC  TENDER","expiryDate":"2027-09-15"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"3","name":"SGC DSC  TENDER","expiryDate":"2027-09-17"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL - SDC    POLICY NO : 17100036251100000002","amount":"116738","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL- SSL     POLICY NO : 17100036251100000001","amount":"56113","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL- SDC   POLICY NO : 17100036253300000002","amount":"31330","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL-SSL     POLICY NO : 17100036253300000001","amount":"15348","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL -SGC","amount":"","renewalDate":""}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL-SGC","amount":"","renewalDate":""}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"2","policyHolder":"SWASTIK DATTA SATPUTE","dateOfCommencement":"2021-03-01","policyNo":"918750074","planCode":"915","yearsToPay":"16 YEARS","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-03-09","renewalAmt":"36147","sumAssured":"500000","agencyCode":"13883","company":"","insuranceType":"","paymentDetails":"09.03.2026 AMT : 36,147 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"3","policyHolder":"AMAN DATTA SATPUTE","dateOfCommencement":"2013-12-05","policyNo":"926860875","planCode":"75","yearsToPay":"20 YEARS","maturityYears":"20 YEARS","moneyBack":"","dateOfRenewal":"2026-12-05","renewalAmt":"31098","sumAssured":"500000","agencyCode":"","company":"","insuranceType":"","paymentDetails":""}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"4","policyHolder":"MANISHA DATTATRAYA SATPUTE","dateOfCommencement":"2024-12-23","policyNo":"949901485","planCode":"736","yearsToPay":"15 YEARS","maturityYears":"21 YEARS","moneyBack":"","dateOfRenewal":"2026-12-23","renewalAmt":"16321","sumAssured":"500000","agencyCode":"","company":"LIC","insuranceType":"HALF YEARLY","paymentDetails":"23.06.2026 AMT : 16,321 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';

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
  amt_received numeric(12,2),
  payment_details text,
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
  amt_received numeric(12,2),
  payment_details text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger toll_bills_set_updated_at
  before update on toll_bills
  for each row
  execute function set_updated_at();

create index toll_bills_deleted_at_idx on toll_bills (deleted_at);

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
  linked_runsheet_bill_id uuid references runsheet_bills (id) on delete set null,
  linked_toll_bill_id uuid references toll_bills (id) on delete set null,
  source_line_item_id text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table statement_of_bills add constraint statement_of_bills_single_link_check
  check (linked_runsheet_bill_id is null or linked_toll_bill_id is null);

create trigger statement_of_bills_set_updated_at
  before update on statement_of_bills
  for each row
  execute function set_updated_at();

create index statement_of_bills_deleted_at_idx on statement_of_bills (deleted_at);
create index statement_of_bills_linked_runsheet_bill_idx on statement_of_bills (linked_runsheet_bill_id)
  where linked_runsheet_bill_id is not null;
create index statement_of_bills_linked_toll_bill_idx on statement_of_bills (linked_toll_bill_id)
  where linked_toll_bill_id is not null;
create index statement_of_bills_source_line_item_idx on statement_of_bills (linked_toll_bill_id, source_line_item_id)
  where linked_toll_bill_id is not null and source_line_item_id is not null;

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

insert into bill_option_pools (pool_type, label, metadata) values
  ('vendor_code', '11037928', '{}'),
  ('supplier', 'SHREE DATTA CARRIERS', '{"address": "C-214/215 STEEL CHAMBER TOWER\nPLOT NO.514, KALAMBOLI, NAVI MUMBAI 410 218"}'),
  ('site', 'Koyali Terminal', '{"address": "KOYALI TERMINAL, GUJRAT", "hsnSac": ""}'),
  ('site', 'LBP-Trombay', '{"address": "LBP TROMBAY\nNEAR TATA THERMAL PLANT , CORRI\nMUMBAI", "hsnSac": "3236"}'),
  ('site', 'LBP-Mumbai', '{"address": "LBP MUMBAI\nNEAR TATA THERMAL PLANT , CORRIDOR\nMUMBAI", "hsnSac": "3267"}'),
  ('site', 'LBP-Silvassa', '{"address": "LBP SILVASSA,IOCL\nPLOT NO 75/1,KARAJGAM,PO:AMBOLI\nSILVASSA, UT OF D&NH AND D&D", "hsnSac": "3136"}'),
  ('site', 'LBP-Taloja', '{"address": "LBP TALOJA\nPLOT NO.T-20, MIDC, TALOJA\nNAVI MUMBAI", "hsnSac": "3240"}'),
  ('site', 'Grease Plant Vashi', '{"address": "GREASE PLANT VASHI\nKUKSHET VILLAGE \nNAVI MUMBAI", "hsnSac": "3237"}'),
  ('site', 'Ganesh Benzoplast', '{"address": "GANESH BENZOPLAST LIMITED\nNEAR JNPT LIQUID STORAGE AREA\nNAVI MUMBAI", "hsnSac": "32V2"}'),
  ('gstin_na', 'Not Applicable', '{}'),
  ('gstin', '27AAACI1681G1ZP', '{}'),
  ('place_of_supply', 'Maharashtra', '{}');
