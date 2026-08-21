import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export type StatementOfBillColumnKey =
  | "pmt_status"
  | "bill_no"
  | "bill_date"
  | "loading_date"
  | "lr_runsheet_no"
  | "tanker_no"
  | "from_location"
  | "to_location"
  | "product"
  | "party_name"
  | "loaded_qty"
  | "unloaded_qty"
  | "shortage_qty"
  | "rate_rs"
  | "bill_value"
  | "detention_charges"
  | "advance"
  | "advance_details"
  | "tds_amt"
  | "shortage_amt"
  | "commission_amt"
  | "amount_diff"
  | "amt_received"
  | "payment_status"
  | "payment_details";

export type StatementOfBillColumnFilterType = "text" | "enum" | "date-range";
export type StatementOfBillColumnKind = "text" | "number" | "money" | "date" | "enum";

export type StatementOfBillColumnDefinition = {
  key: StatementOfBillColumnKey;
  label: string;
  field: keyof StatementOfBillRow;
  filterType: StatementOfBillColumnFilterType;
  kind: StatementOfBillColumnKind;
};

export const STATEMENT_OF_BILLS_COLUMNS: StatementOfBillColumnDefinition[] = [
  { key: "pmt_status", label: "PMT Status", field: "pmt_status", filterType: "text", kind: "text" },
  { key: "bill_no", label: "Bill No", field: "bill_no", filterType: "text", kind: "text" },
  { key: "bill_date", label: "Bill Date", field: "bill_date", filterType: "date-range", kind: "date" },
  { key: "loading_date", label: "Loading Date", field: "loading_date", filterType: "date-range", kind: "date" },
  { key: "lr_runsheet_no", label: "LR No / Runsheet No", field: "lr_runsheet_no", filterType: "text", kind: "text" },
  { key: "tanker_no", label: "Tanker No", field: "tanker_no", filterType: "text", kind: "text" },
  { key: "from_location", label: "From", field: "from_location", filterType: "text", kind: "text" },
  { key: "to_location", label: "To", field: "to_location", filterType: "text", kind: "text" },
  { key: "product", label: "Product", field: "product", filterType: "text", kind: "text" },
  { key: "party_name", label: "Party's Name", field: "party_name", filterType: "text", kind: "text" },
  { key: "loaded_qty", label: "Loaded Qty", field: "loaded_qty", filterType: "text", kind: "number" },
  { key: "unloaded_qty", label: "Unloaded Qty", field: "unloaded_qty", filterType: "text", kind: "number" },
  { key: "shortage_qty", label: "Shortage Qty", field: "shortage_qty", filterType: "text", kind: "number" },
  { key: "rate_rs", label: "Rate Rs", field: "rate_rs", filterType: "text", kind: "money" },
  { key: "bill_value", label: "Bill Value", field: "bill_value", filterType: "text", kind: "money" },
  { key: "detention_charges", label: "Detention Charges", field: "detention_charges", filterType: "text", kind: "money" },
  { key: "advance", label: "Advance", field: "advance", filterType: "text", kind: "money" },
  { key: "advance_details", label: "Advance Details", field: "advance_details", filterType: "text", kind: "text" },
  { key: "tds_amt", label: "TDS Amt", field: "tds_amt", filterType: "text", kind: "money" },
  { key: "shortage_amt", label: "Shortage Amt", field: "shortage_amt", filterType: "text", kind: "money" },
  { key: "commission_amt", label: "Commission Amt", field: "commission_amt", filterType: "text", kind: "money" },
  { key: "amount_diff", label: "Amount Diff", field: "amount_diff", filterType: "text", kind: "money" },
  { key: "amt_received", label: "Amt Received", field: "amt_received", filterType: "text", kind: "money" },
  { key: "payment_status", label: "Payment Status", field: "payment_status", filterType: "enum", kind: "enum" },
  { key: "payment_details", label: "Payment Details", field: "payment_details", filterType: "text", kind: "text" },
];

export const STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[] =
  STATEMENT_OF_BILLS_COLUMNS.map((c) => c.key);

export const DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS: StatementOfBillColumnKey[] = [
  "bill_no",
  "bill_date",
  "tanker_no",
  "from_location",
  "to_location",
  "party_name",
  "bill_value",
  "amt_received",
  "payment_status",
];
