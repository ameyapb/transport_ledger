import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

export type ExportRow = Partial<Record<ExportColumnKey, string | number>>;

export type ExportRowFilters = {
  dateFrom?: string;
  dateTo?: string;
  vehicleNo?: string;
};

export function filterShipmentsForExport(
  shipments: ShipmentRow[],
  filters: ExportRowFilters,
): ShipmentRow[] {
  return shipments.filter((shipment) => {
    if (filters.dateFrom && shipment.date_of_loading < filters.dateFrom) return false;
    if (filters.dateTo && shipment.date_of_loading > filters.dateTo) return false;
    if (filters.vehicleNo && shipment.vehicle_no !== filters.vehicleNo) return false;
    return true;
  });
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
      row[column.key] = column.field === "sr_no" ? index + 1 : (shipment[column.field] as string | number);
    }
    return row;
  });
}
