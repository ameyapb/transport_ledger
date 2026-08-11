import { bucketPaymentStatus, type PaymentStatus } from "@/lib/constants/status";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

export const ENTRIES_SEARCH_FIELDS: (keyof ShipmentRow)[] = [
  "company_name",
  "vehicle_no",
  "shipment_no",
  "lr_no",
  "driver_name",
  "loaded_from",
  "loaded_to",
  "product",
  "loading_party_name",
  "loading_refinery",
];

export const ENTRIES_STATUS_FILTER_ALL = "all" as const;

export type EntriesStatusFilterValue = typeof ENTRIES_STATUS_FILTER_ALL | PaymentStatus;

export type EntriesFilterCriteria = {
  search: string;
  paymentStatus: EntriesStatusFilterValue;
  tollStatus: EntriesStatusFilterValue;
  dateFrom?: string;
  dateTo?: string;
  vehicleNo?: string;
};

function matchesSearch(shipment: ShipmentRow, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (normalized.length === 0) return true;

  return ENTRIES_SEARCH_FIELDS.some((field) =>
    String(shipment[field] ?? "").toLowerCase().includes(normalized),
  );
}

function matchesStatusFilter(value: string, filter: EntriesStatusFilterValue): boolean {
  if (filter === ENTRIES_STATUS_FILTER_ALL) return true;
  return bucketPaymentStatus(value) === filter;
}

function matchesDateRange(dateOfLoading: string, dateFrom?: string, dateTo?: string): boolean {
  if (dateFrom && dateOfLoading < dateFrom) return false;
  if (dateTo && dateOfLoading > dateTo) return false;
  return true;
}

function matchesVehicle(vehicleNo: string, filterVehicleNo?: string): boolean {
  if (!filterVehicleNo) return true;
  return vehicleNo === filterVehicleNo;
}

export function filterEntries(
  shipments: ShipmentRow[],
  criteria: EntriesFilterCriteria,
): ShipmentRow[] {
  return shipments.filter(
    (shipment) =>
      matchesSearch(shipment, criteria.search) &&
      matchesStatusFilter(shipment.payment_status, criteria.paymentStatus) &&
      matchesStatusFilter(shipment.toll_status, criteria.tollStatus) &&
      matchesDateRange(shipment.date_of_loading, criteria.dateFrom, criteria.dateTo) &&
      matchesVehicle(shipment.vehicle_no, criteria.vehicleNo),
  );
}
