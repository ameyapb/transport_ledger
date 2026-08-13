import type { ShipmentRow } from "@/lib/actions/save-shipment";

export const RECENT_ENTRIES_LIMIT = 8;

export function sliceRecentEntries(shipments: ShipmentRow[]): ShipmentRow[] {
  return shipments.slice(0, RECENT_ENTRIES_LIMIT);
}
