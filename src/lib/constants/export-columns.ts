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

export const COLUMN_GROUP = {
  IDENTITY: "identity",
  ROUTE_AND_CARGO: "route_and_cargo",
  QUANTITY_AND_RATE: "quantity_and_rate",
  BILLING: "billing",
  TOLL: "toll",
  PAYMENT: "payment",
} as const;

export type ColumnGroup = (typeof COLUMN_GROUP)[keyof typeof COLUMN_GROUP];

export const COLUMN_GROUP_LABEL: Record<ColumnGroup, string> = {
  [COLUMN_GROUP.IDENTITY]: "Identity",
  [COLUMN_GROUP.ROUTE_AND_CARGO]: "Route & Cargo",
  [COLUMN_GROUP.QUANTITY_AND_RATE]: "Quantity & Rate",
  [COLUMN_GROUP.BILLING]: "Billing",
  [COLUMN_GROUP.TOLL]: "Toll",
  [COLUMN_GROUP.PAYMENT]: "Payment",
};

export type ExportColumnDefinition = {
  key: ExportColumnKey;
  label: string;
  field: keyof ShipmentRow | "sr_no";
  filterType: ColumnFilterType;
  group: ColumnGroup;
};

export const EXPORT_COLUMNS: ExportColumnDefinition[] = [
  { key: "sr_no", label: "SR No", field: "sr_no", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "company_name", label: "Company Name", field: "company_name", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "date_of_loading", label: "Date of Loading", field: "date_of_loading", filterType: "date-range", group: COLUMN_GROUP.IDENTITY },
  { key: "vehicle_no", label: "Vehicle No", field: "vehicle_no", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "shipment_no", label: "Shipment No", field: "shipment_no", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "lr_no", label: "LR No", field: "lr_no", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "driver_name", label: "Driver", field: "driver_name", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "license_no", label: "License No", field: "license_no", filterType: "text", group: COLUMN_GROUP.IDENTITY },
  { key: "loaded_from", label: "Loaded From", field: "loaded_from", filterType: "text", group: COLUMN_GROUP.ROUTE_AND_CARGO },
  { key: "loaded_to", label: "Loaded To", field: "loaded_to", filterType: "text", group: COLUMN_GROUP.ROUTE_AND_CARGO },
  { key: "product", label: "Product", field: "product", filterType: "text", group: COLUMN_GROUP.ROUTE_AND_CARGO },
  { key: "loading_party_name", label: "Loading Tender/Party Name", field: "loading_party_name", filterType: "text", group: COLUMN_GROUP.ROUTE_AND_CARGO },
  { key: "vehicle_qnt", label: "Vehicle Qty", field: "vehicle_qnt", filterType: "text", group: COLUMN_GROUP.QUANTITY_AND_RATE },
  { key: "rtkm", label: "RTKM", field: "rtkm", filterType: "text", group: COLUMN_GROUP.QUANTITY_AND_RATE },
  { key: "rate", label: "Rate", field: "rate", filterType: "text", group: COLUMN_GROUP.QUANTITY_AND_RATE },
  { key: "bill_amount", label: "Bill Amount", field: "bill_amount", filterType: "text", group: COLUMN_GROUP.BILLING },
  { key: "short_qty", label: "Short Qty", field: "short_qty", filterType: "text", group: COLUMN_GROUP.QUANTITY_AND_RATE },
  { key: "shortage_rate", label: "Shortage Product Rate/ per litre or unit", field: "shortage_rate", filterType: "text", group: COLUMN_GROUP.QUANTITY_AND_RATE },
  { key: "short_amount", label: "Short Amount", field: "short_amount", filterType: "text", group: COLUMN_GROUP.BILLING },
  { key: "challan_status", label: "Challan Status", field: "challan_status", filterType: "enum", group: COLUMN_GROUP.BILLING },
  { key: "toll_status", label: "Toll Status", field: "toll_status", filterType: "enum", group: COLUMN_GROUP.TOLL },
  { key: "toll_amount", label: "Fastag Toll Amount", field: "toll_amount", filterType: "text", group: COLUMN_GROUP.TOLL },
  { key: "toll_payment_status", label: "Toll Payment Status", field: "toll_payment_status", filterType: "enum", group: COLUMN_GROUP.TOLL },
  { key: "cash_toll", label: "Cash Toll Applicable", field: "cash_toll", filterType: "text", group: COLUMN_GROUP.TOLL },
  { key: "cash_toll_received", label: "Cash Toll Received", field: "cash_toll_received", filterType: "text", group: COLUMN_GROUP.TOLL },
  { key: "toll_amount_received_from_company", label: "Toll Amount Received from Company", field: "toll_amount_received_from_company", filterType: "text", group: COLUMN_GROUP.TOLL },
  { key: "toll_short", label: "Toll Short", field: "toll_short", filterType: "text", group: COLUMN_GROUP.TOLL },
  { key: "payment_status", label: "Payment Status", field: "payment_status", filterType: "enum", group: COLUMN_GROUP.PAYMENT },
  { key: "payment_recd", label: "Trip Amount Received", field: "payment_recd", filterType: "text", group: COLUMN_GROUP.PAYMENT },
  { key: "payment_details", label: "Payment Details (Bank & Date)", field: "payment_details", filterType: "text", group: COLUMN_GROUP.PAYMENT },
  { key: "runsheet_payment_details", label: "Runsheet/ Bill No/ AP210", field: "runsheet_payment_details", filterType: "text", group: COLUMN_GROUP.PAYMENT },
  { key: "entered_by", label: "Entry By", field: "entered_by", filterType: "text", group: COLUMN_GROUP.IDENTITY },
];

export const EXPORT_COLUMN_KEYS: ExportColumnKey[] = EXPORT_COLUMNS.map((c) => c.key);

export const DEFAULT_SELECTED_EXPORT_COLUMN_KEYS: ExportColumnKey[] = [...EXPORT_COLUMN_KEYS];
