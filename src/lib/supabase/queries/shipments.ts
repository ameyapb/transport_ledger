import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

export async function getActiveShipmentsForDashboard(): Promise<ShipmentRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("date_of_loading", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data as ShipmentRow[];
}
