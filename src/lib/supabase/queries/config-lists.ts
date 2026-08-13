import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DRIVERS_TABLE,
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  TOLL_ELIGIBLE_LOCATIONS_TABLE,
  TOLL_ELIGIBLE_TENDERS_TABLE,
  type ConfigListTable,
} from "@/lib/constants/shipment";

export type ConfigListRow = { id: string; value: string };

async function getActiveValues(table: string): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(table)
    .select("value")
    .is("deleted_at", null)
    .order("value");

  if (error || !data) {
    return [];
  }

  return data.map((row: { value: string }) => row.value);
}

export function getTollEligibleLocations(): Promise<string[]> {
  return getActiveValues(TOLL_ELIGIBLE_LOCATIONS_TABLE);
}

export function getTollEligibleTenders(): Promise<string[]> {
  return getActiveValues(TOLL_ELIGIBLE_TENDERS_TABLE);
}

export function getProducts(): Promise<string[]> {
  return getActiveValues(PRODUCTS_TABLE);
}

export function getLoadingPartyNames(): Promise<string[]> {
  return getActiveValues(LOADING_PARTY_NAMES_TABLE);
}

export function getDrivers(): Promise<string[]> {
  return getActiveValues(DRIVERS_TABLE);
}

export async function getConfigListWithIds(table: ConfigListTable): Promise<ConfigListRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(table)
    .select("id, value")
    .is("deleted_at", null)
    .order("value");

  if (error || !data) {
    return [];
  }

  return data as ConfigListRow[];
}

export async function isConfigValueTaken(table: ConfigListTable, value: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(table)
    .select("id")
    .ilike("value", value)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return false;
  }

  return data !== null;
}
