import type { ShipmentRow } from "@/lib/actions/save-shipment";

export type ShipmentDateVehicleFilter = {
  dateFrom?: string;
  dateTo?: string;
  vehicleNo?: string;
};

/**
 * Shared inclusive date-range + exact vehicle-number match predicate.
 * Used by both the on-screen table filter (`filterEntries`) and the
 * export/print row builder (`filterShipmentsForExport`) so the two stay
 * consistent by construction rather than by two hand-kept-in-sync copies.
 */
export function matchesShipmentDateVehicleFilter(
  shipment: Pick<ShipmentRow, "date_of_loading" | "vehicle_no">,
  filter: ShipmentDateVehicleFilter,
): boolean {
  if (filter.dateFrom && shipment.date_of_loading < filter.dateFrom) return false;
  if (filter.dateTo && shipment.date_of_loading > filter.dateTo) return false;
  if (filter.vehicleNo && shipment.vehicle_no !== filter.vehicleNo) return false;
  return true;
}
