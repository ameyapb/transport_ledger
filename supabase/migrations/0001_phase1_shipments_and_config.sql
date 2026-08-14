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
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"4","registrationNo":"MH43BX8845","regDate":"2023-01-03","fitness":"2027-01-01","tax":"2026-01-31","insurance":"2026-12-13","puc":"2026-05-16","permit5yr":"2028-01-03","np1yr":"2027-01-03","calibration":"2027-05-22","kl1":"30","explosiveForm9":"2029-01-16","kl2":"35","chassisNo":"33065","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"5","registrationNo":"MH43BX8846","regDate":"2023-01-03","fitness":"2027-01-01","tax":"2026-01-31","insurance":"2026-12-13","puc":"2026-08-08","permit5yr":"2028-01-02","np1yr":"2027-01-02","calibration":"2027-04-26","kl1":"22","explosiveForm9":"2029-01-16","kl2":"22","chassisNo":"20684","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"6","registrationNo":"MH43BX9550","regDate":"2023-02-02","fitness":"2027-01-30","tax":"2026-02-28","insurance":"2027-01-10","puc":"2026-02-20","permit5yr":"2028-02-05","np1yr":"2027-02-05","calibration":"2027-07-16","kl1":"29","explosiveForm9":"2029-08-06","kl2":"29","chassisNo":"35318","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"7","registrationNo":"MH43BX9552","regDate":"2023-02-02","fitness":"2027-01-30","tax":"2026-02-28","insurance":"2027-01-09","puc":"2026-04-06","permit5yr":"2028-02-05","np1yr":"2027-02-05","calibration":"2026-06-04","kl1":"27","explosiveForm9":"2029-10-02","kl2":"29","chassisNo":"29442","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"8","registrationNo":"MH43BX9553","regDate":"2023-02-02","fitness":"2027-01-30","tax":"2026-02-28","insurance":"2027-01-09","puc":"2026-03-28","permit5yr":"2028-02-05","np1yr":"2027-02-05","calibration":"2026-08-06","kl1":"29","explosiveForm9":"2029-09-30","kl2":"29","chassisNo":"35621","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"9","registrationNo":"MH04KF8754","regDate":"2021-04-05","fitness":"2027-04-01","tax":"2026-05-31","insurance":"2027-03-01","puc":"2026-01-23","permit5yr":"1931-04-07","np1yr":"2027-04-07","calibration":"2026-12-10","kl1":"18","explosiveForm9":"2027-06-05","kl2":"22","chassisNo":"1871","vltd":"TATA MOTORS","vltdRenewal":"2028-05-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"10","registrationNo":"MH04KF8756","regDate":"2021-04-05","fitness":"2027-04-03","tax":"2026-06-30","insurance":"2027-03-22","puc":"2025-10-23","permit5yr":"1931-04-07","np1yr":"2027-04-07","calibration":"2027-07-26","kl1":"29","explosiveForm9":"2027-06-07","kl2":"29","chassisNo":"4270","vltd":"TATA MOTORS","vltdRenewal":"2028-05-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"11","registrationNo":"MH04KF8757","regDate":"2021-04-05","fitness":"2027-03-30","tax":"2026-06-30","insurance":"2027-03-22","puc":"2026-03-23","permit5yr":"1931-04-07","np1yr":"2027-04-07","calibration":"2027-02-20","kl1":"25","explosiveForm9":"2027-11-22","kl2":"25","chassisNo":"4787","vltd":"TATA MOTORS","vltdRenewal":"2028-05-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"12","registrationNo":"MH04KF8758","regDate":"2021-04-05","fitness":"2027-03-30","tax":"2026-08-31","insurance":"2027-03-17","puc":"2026-03-23","permit5yr":"1931-04-07","np1yr":"2027-04-07","calibration":"2027-08-02","kl1":"25","explosiveForm9":"2027-06-05","kl2":"25","chassisNo":"3142","vltd":"TATA MOTORS","vltdRenewal":"2028-05-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"13","registrationNo":"MH04KU6793","regDate":"2022-03-25","fitness":"2028-03-23","tax":"2026-06-30","insurance":"2027-03-02","puc":"2026-09-30","permit5yr":"2027-03-29","np1yr":"2027-03-29","calibration":"2026-08-31","kl1":"29","explosiveForm9":"2029-09-21","kl2":"29","chassisNo":"1599","vltd":"TATA MOTORS","vltdRenewal":"2028-04-14"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"14","registrationNo":"MH04KU6795","regDate":"2022-03-25","fitness":"2028-03-25","tax":"2026-08-31","insurance":"2027-03-02","puc":"2026-09-11","permit5yr":"2027-04-17","np1yr":"2027-04-16","calibration":"2026-08-12","kl1":"29","explosiveForm9":"2029-09-29","kl2":"29","chassisNo":"1477","vltd":"TATA MOTORS","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"15","registrationNo":"MH04KU6794","regDate":"2022-03-25","fitness":"2028-04-06","tax":"2026-06-30","insurance":"2027-03-08","puc":"2026-04-24","permit5yr":"2027-04-03","np1yr":"2027-04-03","calibration":"2026-04-24","kl1":"29","explosiveForm9":"2028-04-04","kl2":"29","chassisNo":"5637","vltd":"TATA MOTORS","vltdRenewal":"2029-01-07"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"16","registrationNo":"MH46CU4044","regDate":"2025-03-07","fitness":"2027-03-05","tax":"2026-05-31","insurance":"2027-02-19","puc":"2026-03-06","permit5yr":"1930-03-17","np1yr":"2027-03-17","calibration":"2026-05-26","kl1":"29","explosiveForm9":"1933-04-08","kl2":"29","chassisNo":"2892","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"17","registrationNo":"MH46CU4046","regDate":"2025-03-07","fitness":"2027-03-05","tax":"2026-08-31","insurance":"2027-02-19","puc":"2027-05-29","permit5yr":"1930-03-17","np1yr":"2027-03-17","calibration":"2027-06-02","kl1":"29","explosiveForm9":"1933-04-08","kl2":"29","chassisNo":"2844","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"18","registrationNo":"MH04JK2040","regDate":"2018-03-09","fitness":"2027-03-10","tax":"2026-03-31","insurance":"2027-02-19","puc":"2026-05-28","permit5yr":"2028-03-11","np1yr":"2027-03-11","calibration":"2026-09-03","kl1":"24","explosiveForm9":"2027-03-18","kl2":"24","chassisNo":"55844","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"19","registrationNo":"MH04JK2770","regDate":"2018-03-28","fitness":"2026-12-23","tax":"2026-03-31","insurance":"2027-03-11","puc":"2025-10-12","permit5yr":"2028-04-01","np1yr":"2027-03-23","calibration":"2026-04-06","kl1":"28","explosiveForm9":"2027-04-08","kl2":"24","chassisNo":"58080","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"20","registrationNo":"MH04JK4492","regDate":"2018-05-21","fitness":"2027-03-19","tax":"2026-05-31","insurance":"2027-05-25","puc":"2026-03-22","permit5yr":"2028-05-22","np1yr":"2027-03-23","calibration":"2027-04-08","kl1":"24","explosiveForm9":"2029-06-17","kl2":"24","chassisNo":"61268","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"21","registrationNo":"MH04JK4493","regDate":"2018-05-21","fitness":"2026-12-26","tax":"2026-12-31","insurance":"2027-05-25","puc":"2026-01-29","permit5yr":"2028-05-22","np1yr":"2027-03-23","calibration":"2026-06-02","kl1":"28","explosiveForm9":"2026-06-18","kl2":"24","chassisNo":"61276","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"22","registrationNo":"MH04JK5504","regDate":"2018-06-25","fitness":"2027-03-09","tax":"2026-03-31","insurance":"2026-10-09","puc":"2025-09-19","permit5yr":"2027-09-28","np1yr":"2026-09-28","calibration":"2026-12-29","kl1":"","explosiveForm9":"2028-08-17","kl2":"20","chassisNo":"13776","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"23","registrationNo":"MH04JK5411","regDate":"2018-06-22","fitness":"2027-02-23","tax":"2025-03-31","insurance":"2027-06-03","puc":"2026-07-13","permit5yr":"2027-03-17","np1yr":"-","calibration":"2026-07-21","kl1":"20","explosiveForm9":"2029-07-05","kl2":"20","chassisNo":"1419","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"24","registrationNo":"MH46BM4119","regDate":"2020-03-17","fitness":"2028-03-15","tax":"2026-07-31","insurance":"2027-02-16","puc":"2026-09-13","permit5yr":"1930-03-20","np1yr":"2027-03-18","calibration":"2026-08-31","kl1":"29","explosiveForm9":"2028-10-15","kl2":"29","chassisNo":"18935","vltd":"Thane Sandeep","vltdRenewal":"2028-03-08"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"25","registrationNo":"MH46BM4122","regDate":"2020-03-17","fitness":"2028-03-16","tax":"2026-07-31","insurance":"2027-02-19","puc":"2027-07-13","permit5yr":"1930-03-20","np1yr":"2027-03-18","calibration":"2027-06-22","kl1":"27","explosiveForm9":"2028-10-26","kl2":"28","chassisNo":"92079","vltd":"Thane Sandeep","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"26","registrationNo":"MH46BM8185","regDate":"2021-08-18","fitness":"2027-08-18","tax":"2026-07-31","insurance":"2027-07-29","puc":"2026-09-03","permit5yr":"2026-08-19","np1yr":"2026-08-19","calibration":"2027-08-06","kl1":"29","explosiveForm9":"2028-08-17","kl2":"29","chassisNo":"12748","vltd":"TATA MOTORS","vltdRenewal":"2027-09-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"27","registrationNo":"MH46BM8186","regDate":"2021-08-18","fitness":"2027-08-18","tax":"2025-10-31","insurance":"2027-07-29","puc":"2026-09-03","permit5yr":"2026-08-19","np1yr":"2026-08-19","calibration":"2027-06-10","kl1":"27","explosiveForm9":"2028-08-17","kl2":"29","chassisNo":"12803","vltd":"TATA MOTORS","vltdRenewal":"2027-09-20"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"28","registrationNo":"MH04JU4874","regDate":"2019-04-24","fitness":"2027-10-21","tax":"2026-03-31","insurance":"2027-02-04","puc":"2026-11-08","permit5yr":"2029-05-02","np1yr":"2027-03-25","calibration":"2027-04-22","kl1":"29","explosiveForm9":"2027-08-31","kl2":"29","chassisNo":"172","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"29","registrationNo":"MH04LE0817","regDate":"2022-07-22","fitness":"2028-07-22","tax":"2026-07-31","insurance":"2027-07-13","puc":"2027-07-09","permit5yr":"2027-07-27","np1yr":"2027-07-27","calibration":"2027-02-02","kl1":"27","explosiveForm9":"2028-08-28","kl2":"28","chassisNo":"18259","vltd":"","vltdRenewal":"2028-06-14"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"30","registrationNo":"MH46AF5790","regDate":"2015-04-24","fitness":"2026-10-24","tax":"2025-12-31","insurance":"2027-01-08","puc":"2026-04-29","permit5yr":"2029-12-19","np1yr":"2026-12-19","calibration":"2026-12-26","kl1":"24","explosiveForm9":"2027-06-14","kl2":"24","chassisNo":"10264","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"31","registrationNo":"MH46AF7450","regDate":"2015-07-27","fitness":"2027-04-14","tax":"2026-08-31","insurance":"2027-04-10","puc":"2026-04-14","permit5yr":"1930-01-06","np1yr":"2027-04-17","calibration":"2026-06-18","kl1":"24","explosiveForm9":"2027-08-21","kl2":"24","chassisNo":"11172","vltd":"","vltdRenewal":"2028-04-22"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"32","registrationNo":"MH04HD6842","regDate":"2016-08-08","fitness":"2026-10-17","tax":"2026-04-30","insurance":"2027-07-22","puc":"2026-02-11","permit5yr":"1931-03-29","np1yr":"2027-03-29","calibration":"2027-03-11","kl1":"","explosiveForm9":"2028-08-15","kl2":"24","chassisNo":"7197","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"33","registrationNo":"MH04HD6843","regDate":"2016-08-08","fitness":"2026-10-20","tax":"2026-05-31","insurance":"2027-07-22","puc":"2025-12-27","permit5yr":"1931-03-29","np1yr":"2027-02-23","calibration":"2026-05-28","kl1":"24","explosiveForm9":"2028-08-15","kl2":"24","chassisNo":"7198","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"34","registrationNo":"MH04HD6833","regDate":"2016-08-08","fitness":"2026-10-25","tax":"2026-03-31","insurance":"2027-06-23","puc":"2026-03-14","permit5yr":"1931-03-29","np1yr":"2027-03-29","calibration":"2027-03-11","kl1":"","explosiveForm9":"2028-08-15","kl2":"24","chassisNo":"7112","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"35","registrationNo":"MH04GC2584","regDate":"2013-04-23","fitness":"2026-09-07","tax":"2026-01-31","insurance":"2027-04-20","puc":"2026-03-20","permit5yr":"2027-10-31","np1yr":"2026-10-31","calibration":"2027-03-25","kl1":"","explosiveForm9":"2028-05-09","kl2":"24","chassisNo":"106","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"36","registrationNo":"MH46DL0244","regDate":"2026-07-30","fitness":"2028-07-20","tax":"2027-06-30","insurance":"2027-07-01","puc":"","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"17011","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"37","registrationNo":"MH46DC9854","regDate":"2026-07-22","fitness":"2028-07-20","tax":"2026-09-30","insurance":"2027-07-01","puc":"2027-07-21","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"16935","vltd":"","vltdRenewal":"2028-09-02"}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"38","registrationNo":"MH04EQ3277","regDate":"2010-11-03","fitness":"","tax":"","insurance":"2026-10-31","puc":"","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"39","registrationNo":"MH46CR1060","regDate":"2024-04-20","fitness":"","tax":"","insurance":"2027-04-19","puc":"","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"40","registrationNo":"MH46Z5604","regDate":"2014-07-02","fitness":"","tax":"","insurance":"2027-06-29","puc":"2026-05-25","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"41","registrationNo":"MH46AN2228","regDate":"2015-04-15","fitness":"","tax":"","insurance":"2026-11-27","puc":"2026-05-25","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"42","registrationNo":"MH05M0339","regDate":"1997-06-25","fitness":"","tax":"","insurance":"","puc":"2026-05-25","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"43","registrationNo":"MH46BH9856","regDate":"2018-03-13","fitness":"","tax":"","insurance":"2027-02-14","puc":"","permit5yr":"","np1yr":"","calibration":"","kl1":"","explosiveForm9":"","kl2":"","chassisNo":"","vltd":"","vltdRenewal":""}'::jsonb, false from doc_partitions where name = 'Vehicle Documents';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"1","name":"SSL DSC  TENDER","expiryDate":"2028-07-22"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"2","name":"SDC DSC  TENDER","expiryDate":"2027-09-15"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"3","name":"SGC DSC  TENDER","expiryDate":"2027-09-17"}'::jsonb, false from doc_partitions where name = 'DSC';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL - SDC    POLICY NO : 17100036251100000002","amount":"116738","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL- SSL     POLICY NO : 17100036251100000001","amount":"56113","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL- SDC   POLICY NO : 17100036253300000002","amount":"31330","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL-SSL     POLICY NO : 17100036253300000001","amount":"15348","renewalDate":"2027-05-05"}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"CLL -SGC","amount":"","renewalDate":""}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"policyName":"PLL-SGC","amount":"","renewalDate":""}'::jsonb, false from doc_partitions where name = 'Company Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"1","policyHolder":"SNEHAL AMAN SATPUTE","dateOfCommencement":"2025-03-20","policyNo":"949918873","planCode":"720","yearsToPay":"15 YEARS","maturityYears":"20 YEARS","moneyBack":"EVERY 5 YEARS","dateOfRenewal":"2027-03-20","renewalAmt":"77874","sumAssured":"1000000","agencyCode":"0180088C","company":"","insuranceType":"","paymentDetails":"20.03.2026 AMT : 77,874 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"2","policyHolder":"SWASTIK DATTA SATPUTE","dateOfCommencement":"2021-03-01","policyNo":"918750074","planCode":"915","yearsToPay":"16 YEARS","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-03-09","renewalAmt":"36147","sumAssured":"500000","agencyCode":"13883","company":"","insuranceType":"","paymentDetails":"09.03.2026 AMT : 36,147 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"3","policyHolder":"AMAN DATTA SATPUTE","dateOfCommencement":"2013-12-05","policyNo":"926860875","planCode":"75","yearsToPay":"20 YEARS","maturityYears":"20 YEARS","moneyBack":"","dateOfRenewal":"2026-12-05","renewalAmt":"31098","sumAssured":"500000","agencyCode":"","company":"","insuranceType":"","paymentDetails":""}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"4","policyHolder":"MANISHA DATTATRAYA SATPUTE","dateOfCommencement":"2024-12-23","policyNo":"949901485","planCode":"736","yearsToPay":"15 YEARS","maturityYears":"21 YEARS","moneyBack":"","dateOfRenewal":"2026-12-23","renewalAmt":"16321","sumAssured":"500000","agencyCode":"","company":"LIC","insuranceType":"HALF YEARLY","paymentDetails":"23.06.2026 AMT : 16,321 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"5","policyHolder":"MANISHA DATTATRAYA SATPUTE","dateOfCommencement":"2011-02-25","policyNo":"991321603","planCode":"149","yearsToPay":"16 YEARS","maturityYears":"64 YEARS","moneyBack":"","dateOfRenewal":"2027-02-28","renewalAmt":"41046","sumAssured":"550000","agencyCode":"","company":"LIC","insuranceType":"","paymentDetails":"28.02.2026 AMT : 41,046 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"6","policyHolder":"MANISHA DATTATRAYA SATPUTE","dateOfCommencement":"2018-03-21","policyNo":"909712573","planCode":"836","yearsToPay":"15 YEARS","maturityYears":"21 YEARS","moneyBack":"","dateOfRenewal":"2027-03-24","renewalAmt":"28371","sumAssured":"500000","agencyCode":"","company":"LIC","insuranceType":"","paymentDetails":"24.03.2026 AMT : 28,371 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"7","policyHolder":"AMAN DATTA SATPUTE & SNEHAL AMAN SATPUTE & KARNAA SATPUTE","dateOfCommencement":"","policyNo":"1.40600612524e+19","planCode":"","yearsToPay":"","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-03-28","renewalAmt":"39738","sumAssured":"2500000","agencyCode":"","company":"NIA","insuranceType":"FLOATER MEDICLAIM","paymentDetails":"24.03.2026 AMT : 30,968 AMEX CARD AMAN 16.05.2026 AMT : 8,770 FOR KARNAA ENDORSEMENT"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"8","policyHolder":"SWASTIK DATTA SATPUTE","dateOfCommencement":"","policyNo":"1.40600612524e+19","planCode":"","yearsToPay":"","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-03-27","renewalAmt":"8162","sumAssured":"","agencyCode":"","company":"NIA","insuranceType":"MEDICLAIM","paymentDetails":"24.03.2026 AMT : 8,162 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"9","policyHolder":"DATTATRAY DAGADU SATPUTE & MANISHA SATPUTE","dateOfCommencement":"2023-04-28","policyNo":"1.40600612695e+19","planCode":"","yearsToPay":"","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-04-24","renewalAmt":"64193","sumAssured":"1000000","agencyCode":"","company":"NIA","insuranceType":"MEDICLAIM","paymentDetails":"24.04.2026 AMT : 64,193 IDFC ASHVA AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"10","policyHolder":"AMAN DATTA SATPUTE","dateOfCommencement":"","policyNo":"2N694677604","planCode":"","yearsToPay":"","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-05-04","renewalAmt":"31519","sumAssured":"","agencyCode":"","company":"SBI","insuranceType":"LIFE","paymentDetails":"04.05.2026 AMT : 31,519 AMEX CARD AMAN"}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
insert into doc_rows (id, partition_id, values, ignore_age) select gen_random_uuid(), id, '{"srNo":"11","policyHolder":"DATTATRAY DAGADU SATPUTE & MANISHA SATPUTE","dateOfCommencement":"","policyNo":"1.4060061265e+19","planCode":"","yearsToPay":"","maturityYears":"","moneyBack":"","dateOfRenewal":"2027-04-27","renewalAmt":"10649","sumAssured":"3000000","agencyCode":"","company":"NIA","insuranceType":"TOP UP MEDICLAIM","paymentDetails":""}'::jsonb, false from doc_partitions where name = 'Personal Insurance';
