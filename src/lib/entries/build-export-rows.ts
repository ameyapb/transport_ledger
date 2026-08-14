import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import {
  matchesShipmentDateVehicleFilter,
  type ShipmentDateVehicleFilter,
} from "./shipment-date-vehicle-filter";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

export type ExportRow = Partial<Record<ExportColumnKey, string | number>>;

export type ExportRowFilters = ShipmentDateVehicleFilter;

export function filterShipmentsForExport(
  shipments: ShipmentRow[],
  filters: ExportRowFilters,
): ShipmentRow[] {
  return shipments.filter((shipment) => matchesShipmentDateVehicleFilter(shipment, filters));
}

export function buildExportRows(
  shipments: ShipmentRow[],
  selectedColumnKeys: ExportColumnKey[],
  filters: ExportRowFilters,
): ExportRow[] {
  const filtered = filterShipmentsForExport(shipments, filters);
  const selectedColumns = EXPORT_COLUMNS.filter((column) => selectedColumnKeys.includes(column.key));

  return filtered.map((shipment, index) => {
    const row = {} as ExportRow;
    for (const column of selectedColumns) {
      if (column.field === "sr_no") {
        row[column.key] = index + 1;
      } else if (column.field === "vehicle_qnt") {
        row[column.key] =
          shipment.vehicle_qnt === null ? "" : `${shipment.vehicle_qnt} ${shipment.vehicle_qnt_unit}`.trim();
      } else {
        const value = shipment[column.field];
        row[column.key] = (value === null ? "" : value) as string | number;
      }
    }
    return row;
  });
}
