-- 0001_phase1_shipments_and_config.sql
-- Phase 0b backend foundation: shipments table + config tables for Phase 1 (Entries - Daily Loading).
-- RLS policies below are intentionally permissive (USING (true) / WITH CHECK (true)) because no
-- Supabase Auth session exists yet. This is a temporary placeholder, tightened in Phase 6.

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
  toll_short numeric(12,2),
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

alter table shipments enable row level security;

create policy shipments_allow_all on shipments
  for all
  using (true)
  with check (true);

create table toll_eligible_locations (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table toll_eligible_locations enable row level security;

create policy toll_eligible_locations_allow_all on toll_eligible_locations
  for all
  using (true)
  with check (true);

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

create policy toll_eligible_tenders_allow_all on toll_eligible_tenders
  for all
  using (true)
  with check (true);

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

create policy products_allow_all on products
  for all
  using (true)
  with check (true);

insert into products (value) values
  ('Petrol'),
  ('Diesel'),
  ('LPG'),
  ('Kerosene'),
  ('Crude Oil'),
  ('Naphtha'),
  ('Furnace Oil');

create table loading_party_names (
  id uuid primary key default gen_random_uuid(),
  value text not null,
  is_custom boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

alter table loading_party_names enable row level security;

create policy loading_party_names_allow_all on loading_party_names
  for all
  using (true)
  with check (true);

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
