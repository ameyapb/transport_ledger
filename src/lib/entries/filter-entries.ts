import { bucketBillingStatus, type BillingStatus } from "@/lib/constants/status";
import { EXPORT_COLUMNS, type ColumnFilterType, type ExportColumnKey } from "@/lib/constants/export-columns";
import {
  matchesShipmentDateVehicleFilter,
  type ShipmentDateVehicleFilter,
} from "./shipment-date-vehicle-filter";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ENTRIES_SEARCH_FIELDS: (keyof ShipmentRow)[] = [
  "company_name",
  "vehicle_no",
  "shipment_no",
  "lr_no",
  "driver_name",
  "loaded_from",
  "loaded_to",
  "product",
  "loading_party_name",
];

export const ENTRIES_STATUS_FILTER_ALL = "all" as const;

export type EntriesStatusFilterValue = typeof ENTRIES_STATUS_FILTER_ALL | BillingStatus;

export type ColumnFilterDateRangeValue = { from?: string; to?: string };

export type ColumnFilter = {
  columnKey: ExportColumnKey;
  type: ColumnFilterType;
  value: string | ColumnFilterDateRangeValue;
};

export type EntriesFilterCriteria = {
  search: string;
  columnFilters: ColumnFilter[];
} & ShipmentDateVehicleFilter;

function matchesSearch(shipment: ShipmentRow, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (normalized.length === 0) return true;

  return ENTRIES_SEARCH_FIELDS.some((field) =>
    String(shipment[field] ?? "").toLowerCase().includes(normalized),
  );
}

function resolveColumnFieldValue(shipment: ShipmentRow, columnKey: ExportColumnKey): string {
  const column = EXPORT_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column || column.field === "sr_no") return "";
  return String(shipment[column.field] ?? "");
}

function matchesTextFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const value = typeof filter.value === "string" ? filter.value : "";
  const normalized = value.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return resolveColumnFieldValue(shipment, filter.columnKey).toLowerCase().includes(normalized);
}

function matchesEnumFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const value = typeof filter.value === "string" ? filter.value : "";
  if (value === ENTRIES_STATUS_FILTER_ALL || value.length === 0) return true;
  return bucketBillingStatus(resolveColumnFieldValue(shipment, filter.columnKey)) === value;
}

function matchesDateRangeFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  const range = typeof filter.value === "object" ? filter.value : {};
  const fieldValue = resolveColumnFieldValue(shipment, filter.columnKey);
  if (range.from && fieldValue < range.from) return false;
  if (range.to && fieldValue > range.to) return false;
  return true;
}

const COLUMN_FILTER_MATCHERS: Record<ColumnFilterType, (shipment: ShipmentRow, filter: ColumnFilter) => boolean> = {
  text: matchesTextFilter,
  enum: matchesEnumFilter,
  "date-range": matchesDateRangeFilter,
};

function matchesColumnFilter(shipment: ShipmentRow, filter: ColumnFilter): boolean {
  return COLUMN_FILTER_MATCHERS[filter.type](shipment, filter);
}

export function filterEntries(
  shipments: ShipmentRow[],
  criteria: EntriesFilterCriteria,
): ShipmentRow[] {
  return shipments.filter(
    (shipment) =>
      matchesSearch(shipment, criteria.search) &&
      criteria.columnFilters.every((filter) => matchesColumnFilter(shipment, filter)) &&
      matchesShipmentDateVehicleFilter(shipment, criteria),
  );
}
