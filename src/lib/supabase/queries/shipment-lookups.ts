import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";

export type DistinctLookupField =
  | "entered_by"
  | "vehicle_no"
  | "lr_no"
  | "driver_name"
  | "loaded_from"
  | "loaded_to"
  | "loading_refinery";

export async function getDistinctFieldValues(field: DistinctLookupField): Promise<string[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select(field)
    .is("deleted_at", null)
    .not(field, "is", null);

  if (error || !data) {
    return [];
  }

  const rows = data as Record<string, unknown>[];
  const values = rows
    .map((row) => row[field] as string)
    .filter((value) => value.trim().length > 0);

  return Array.from(new Set(values)).sort();
}

export async function getLastEnteredBy(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("entered_by")
    .is("deleted_at", null)
    .not("entered_by", "is", null)
    .order("date_of_loading", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0].entered_by as string;
}

export async function getRtkmForRoute(
  loadedFrom: string,
  loadedTo: string,
): Promise<number | null> {
  const normalizedFrom = loadedFrom.trim();
  const normalizedTo = loadedTo.trim();

  if (normalizedFrom.length === 0 || normalizedTo.length === 0) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("rtkm")
    .is("deleted_at", null)
    .ilike("loaded_from", normalizedFrom)
    .ilike("loaded_to", normalizedTo)
    .order("date_of_loading", { ascending: false })
    .limit(1);

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0].rtkm as number | null;
}

export async function isShipmentNoTaken(
  shipmentNo: string,
  excludeId?: string,
): Promise<boolean> {
  const normalized = shipmentNo.trim();

  if (normalized.length === 0) {
    return false;
  }

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from(SHIPMENTS_TABLE)
    .select("id")
    .ilike("shipment_no", normalized.toLowerCase())
    .is("deleted_at", null);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    return false;
  }

  return data !== null;
}

export async function isLrNoTaken(lrNo: string, excludeId?: string): Promise<boolean> {
  const normalized = lrNo.trim();

  if (normalized.length === 0) {
    return false;
  }

  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from(SHIPMENTS_TABLE)
    .select("id")
    .ilike("lr_no", normalized.toLowerCase())
    .is("deleted_at", null);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    return false;
  }

  return data !== null;
}
