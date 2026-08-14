import type { ShipmentRow } from "@/lib/actions/save-shipment";

export type ExportColumnKey =
  | "sr_no"
  | "company_name"
  | "date_of_loading"
  | "vehicle_no"
  | "shipment_no"
  | "lr_no"
  | "driver_name"
  | "license_no"
  | "loaded_from"
  | "loaded_to"
  | "product"
  | "loading_party_name"
  | "vehicle_qnt"
  | "rtkm"
  | "rate"
  | "bill_amount"
  | "short_qty"
  | "shortage_rate"
  | "short_amount"
  | "challan_status"
  | "toll_status"
  | "toll_amount"
  | "toll_payment_status"
  | "cash_toll"
  | "cash_toll_received"
  | "toll_amount_received_from_company"
  | "toll_short"
  | "payment_status"
  | "payment_recd"
  | "payment_details"
  | "runsheet_payment_details"
  | "entered_by";

export type ColumnFilterType = "text" | "enum" | "date-range";

export type ExportColumnDefinition = {
  key: ExportColumnKey;
  label: string;
  field: keyof ShipmentRow | "sr_no";
  filterType: ColumnFilterType;
};

export const EXPORT_COLUMNS: ExportColumnDefinition[] = [
  { key: "sr_no", label: "SR No", field: "sr_no", filterType: "text" },
  { key: "company_name", label: "Company Name", field: "company_name", filterType: "text" },
  { key: "date_of_loading", label: "Date of Loading", field: "date_of_loading", filterType: "date-range" },
  { key: "vehicle_no", label: "Vehicle No", field: "vehicle_no", filterType: "text" },
  { key: "shipment_no", label: "Shipment No", field: "shipment_no", filterType: "text" },
  { key: "lr_no", label: "LR No", field: "lr_no", filterType: "text" },
  { key: "driver_name", label: "Driver", field: "driver_name", filterType: "text" },
  { key: "license_no", label: "License No", field: "license_no", filterType: "text" },
  { key: "loaded_from", label: "Loaded From", field: "loaded_from", filterType: "text" },
  { key: "loaded_to", label: "Loaded To", field: "loaded_to", filterType: "text" },
  { key: "product", label: "Product", field: "product", filterType: "text" },
  { key: "loading_party_name", label: "Loading Tender/Party Name", field: "loading_party_name", filterType: "text" },
  { key: "vehicle_qnt", label: "Vehicle Qty", field: "vehicle_qnt", filterType: "text" },
  { key: "rtkm", label: "RTKM", field: "rtkm", filterType: "text" },
  { key: "rate", label: "Rate", field: "rate", filterType: "text" },
  { key: "bill_amount", label: "Bill Amount", field: "bill_amount", filterType: "text" },
  { key: "short_qty", label: "Short Qty", field: "short_qty", filterType: "text" },
  { key: "shortage_rate", label: "Shortage Product Rate/ per litre or unit", field: "shortage_rate", filterType: "text" },
  { key: "short_amount", label: "Short Amount", field: "short_amount", filterType: "text" },
  { key: "challan_status", label: "Challan Status", field: "challan_status", filterType: "enum" },
  { key: "toll_status", label: "Toll Status", field: "toll_status", filterType: "enum" },
  { key: "toll_amount", label: "Fastag Toll Amount", field: "toll_amount", filterType: "text" },
  { key: "toll_payment_status", label: "Toll Payment Status", field: "toll_payment_status", filterType: "enum" },
  { key: "cash_toll", label: "Cash Toll Applicable", field: "cash_toll", filterType: "text" },
  { key: "cash_toll_received", label: "Cash Toll Received", field: "cash_toll_received", filterType: "text" },
  { key: "toll_amount_received_from_company", label: "Toll Amount Received from Company", field: "toll_amount_received_from_company", filterType: "text" },
  { key: "toll_short", label: "Toll Short", field: "toll_short", filterType: "text" },
  { key: "payment_status", label: "Payment Status", field: "payment_status", filterType: "enum" },
  { key: "payment_recd", label: "Trip Amount Received", field: "payment_recd", filterType: "text" },
  { key: "payment_details", label: "Payment Details (Bank & Date)", field: "payment_details", filterType: "text" },
  { key: "runsheet_payment_details", label: "Runsheet/ Bill No/ AP210", field: "runsheet_payment_details", filterType: "text" },
  { key: "entered_by", label: "Entry By", field: "entered_by", filterType: "text" },
];

export const EXPORT_COLUMN_KEYS: ExportColumnKey[] = EXPORT_COLUMNS.map((c) => c.key);

export const DEFAULT_SELECTED_EXPORT_COLUMN_KEYS: ExportColumnKey[] = [...EXPORT_COLUMN_KEYS];
