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
      when rtkm is not null and rtkm > 0 then vehicle_qnt * rate * rtkm
      else vehicle_qnt * rate
    end
  ) stored,
  short_qty numeric(12,2),
  shortage_rate numeric(12,2),
  short_amount numeric(12,2) generated always as (short_qty * shortage_rate) stored,
  challan_status text,
  toll_status text,
  toll_amount numeric(12,2),
  toll_payment_status text,
  cash_toll numeric(12,2),
  cash_toll_received numeric(12,2),
  toll_short numeric(12,2) generated always as (cash_toll - cash_toll_received) stored,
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

create table toll_eligible_locations (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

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

insert into toll_eligible_locations (value) values
  ('IOCL TROMBAY'),
  ('IOCL SILVASSA'),
  ('IOCL SILVASA'),
  ('IOCL TALOJA'),
  ('IOCL MUMBAI');

create table toll_eligible_tenders (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table toll_eligible_tenders enable row level security;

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

insert into toll_eligible_tenders (value) values
  ('BPCL SP2 SGC'),
  ('BPCL Mumbai ATF SDC'),
  ('BPCL SDC ATF Bina'),
  ('BPCL SSL ATF Bina'),
  ('BPCL SSL FO LDO Black Oil'),
  ('IOCL Trombay Tender');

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
