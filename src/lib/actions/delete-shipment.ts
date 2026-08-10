"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DELETE_SHIPMENT_ACTION_LOG_LABEL,
  DELETE_SHIPMENT_ERROR_INVALID_PIN,
  DELETE_SHIPMENT_ERROR_NOT_FOUND,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";

type DeleteShipmentResult = { success: true } | { success: false; error: string };

export async function deleteShipment(
  id: string,
  pin: string,
): Promise<DeleteShipmentResult> {
  if (pin !== process.env.DELETE_PIN) {
    return { success: false, error: DELETE_SHIPMENT_ERROR_INVALID_PIN };
  }

  const supabase = await createSupabaseServerClient();
  const deletedAt = new Date().toISOString();

  const { error } = await supabase
    .from(SHIPMENTS_TABLE)
    .update({ deleted_at: deletedAt })
    .eq("id", id);

  if (error) {
    return { success: false, error: DELETE_SHIPMENT_ERROR_NOT_FOUND };
  }

  console.log(
    JSON.stringify({
      shipmentId: id,
      action: DELETE_SHIPMENT_ACTION_LOG_LABEL,
      timestamp: deletedAt,
    }),
  );

  return { success: true };
}
