"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkMinimumIdentification } from "@/lib/entry-validation";
import {
  IMPORT_SHIPMENTS_ACTION_LOG_LABEL,
  IMPORT_SHIPMENTS_ERROR_WRITE_FAILED,
  SHIPMENTS_TABLE,
} from "@/lib/constants/shipment";
import type { ShipmentFormInput } from "./save-shipment";

export type ImportShipmentsResult =
  | { success: true; insertedCount: number }
  | { success: false; error: string };

/**
 * Server Actions are network-reachable directly, not just through the Import
 * Data dialog's own client-side skip logic, so this re-applies the same
 * minimum-identification rule (`checkMinimumIdentification`, shared with the
 * interactive entry form) as a last line of defense against arbitrary or
 * malformed rows reaching the bulk insert. This intentionally stays minimal -
 * no full per-record `validateShipment` pass - since duplicate-shipment-no
 * checking is already handled by the caller's signature-based dedup.
 */
function hasMinimumIdentification(input: ShipmentFormInput): boolean {
  return checkMinimumIdentification(input.vehicle_no, input.shipment_no, input.lr_no);
}

export async function importShipments(
  toInsert: ShipmentFormInput[],
): Promise<ImportShipmentsResult> {
  const validRows = toInsert.filter(hasMinimumIdentification);

  if (validRows.length === 0) {
    return { success: true, insertedCount: 0 };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from(SHIPMENTS_TABLE).insert(validRows);

  if (error) {
    return { success: false, error: IMPORT_SHIPMENTS_ERROR_WRITE_FAILED };
  }

  console.log(
    JSON.stringify({
      insertedCount: validRows.length,
      action: IMPORT_SHIPMENTS_ACTION_LOG_LABEL,
      timestamp: new Date().toISOString(),
    }),
  );

  return { success: true, insertedCount: validRows.length };
}
