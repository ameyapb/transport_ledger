"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  IMPORT_SHIPMENTS_ACTION_LOG_LABEL,
  IMPORT_SHIPMENTS_ERROR_WRITE_FAILED,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";
import type { ShipmentFormInput } from "./save-shipment";

export type ImportShipmentsResult =
  | { success: true; insertedCount: number }
  | { success: false; error: string };

export async function importShipments(
  toInsert: ShipmentFormInput[],
): Promise<ImportShipmentsResult> {
  if (toInsert.length === 0) {
    return { success: true, insertedCount: 0 };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(SHIPMENTS_TABLE).insert(toInsert);

  if (error) {
    return { success: false, error: IMPORT_SHIPMENTS_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      insertedCount: toInsert.length,
      action: IMPORT_SHIPMENTS_ACTION_LOG_LABEL,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, insertedCount: toInsert.length };
}
