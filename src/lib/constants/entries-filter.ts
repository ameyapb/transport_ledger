import { BILLING_STATUS, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { ENTRIES_STATUS_FILTER_ALL, type EntriesStatusFilterValue } from "@/lib/entries/filter-entries";
import type { ExportColumnKey } from "@/lib/constants/export-columns";

export const ENTRIES_FILTER_STATUS_OPTIONS: { value: EntriesStatusFilterValue; label: string }[] = [
  { value: ENTRIES_STATUS_FILTER_ALL, label: "All" },
  { value: BILLING_STATUS.PAID, label: BILLING_STATUS_LABEL[BILLING_STATUS.PAID] },
  { value: BILLING_STATUS.PARTIAL, label: BILLING_STATUS_LABEL[BILLING_STATUS.PARTIAL] },
  { value: BILLING_STATUS.PENDING, label: BILLING_STATUS_LABEL[BILLING_STATUS.PENDING] },
];

export const ENTRIES_SEARCH_PLACEHOLDER =
  "Search company, vehicle, shipment/LR no., driver, route, product, party...";

export const EXPORT_FILTER_ACTIVE_LABEL = "Export filter active";
export const EXPORT_FILTER_CLEAR_LABEL = "Clear export filter";

export const EXPORT_DIALOG_TITLE = "Export Columns";
export const EXPORT_DIALOG_CANCEL_LABEL = "Cancel";
export const EXPORT_DIALOG_DATE_FROM_LABEL = "From";
export const EXPORT_DIALOG_DATE_TO_LABEL = "To";
export const EXPORT_DIALOG_VEHICLE_LABEL = "Vehicle";
export const EXPORT_DIALOG_VEHICLE_ALL_LABEL = "All vehicles";
export const EXPORT_DIALOG_SELECT_ALL_LABEL = "Select All";
export const EXPORT_DIALOG_CLEAR_ALL_LABEL = "Clear All";
export const EXPORT_DIALOG_COLUMN_SEARCH_PLACEHOLDER = "Filter columns...";
export const EXPORT_DIALOG_COLUMN_SEARCH_NO_MATCHES = "No columns match your search.";
export const EXPORT_DIALOG_ERROR_NO_COLUMNS = "Select at least one column to export.";
export const EXPORT_DIALOG_SUCCESS_XLSX = "Excel file downloaded";
export const EXPORT_DIALOG_SUCCESS_CSV = "CSV file downloaded";
export const EXPORT_DIALOG_SUCCESS_JSON = "JSON file downloaded";
export const EXPORT_DIALOG_SUCCESS_COPY = "Copied for Excel/Sheets";
export const EXPORT_DIALOG_ERROR_COPY_FAILED = "Copy failed - downloaded as CSV instead";
export const EXPORT_DIALOG_ERROR_XLSX_FAILED = "Could not generate the Excel file. Please try again.";

export const IMPORT_DIALOG_TITLE = "Import Data";
export const IMPORT_DIALOG_FILE_LABEL = "Import file (.json or .csv)";
export const IMPORT_DIALOG_BUTTON_LABEL = "Import";
export const IMPORT_DIALOG_ERROR_NO_FILE = "Choose a .json or .csv file first.";
export const IMPORT_DIALOG_ERROR_UNSUPPORTED_TYPE = "Unsupported file type, choose .json or .csv.";
export const IMPORT_DIALOG_ERROR_PARSE_FAILED = "Could not read the file.";
export const IMPORT_DIALOG_TEMPLATE_CSV_LABEL = "Download CSV template";
export const IMPORT_DIALOG_TEMPLATE_JSON_LABEL = "Download JSON template";
export const IMPORT_DIALOG_TEMPLATE_PROMPT = "Not sure of the format?";
export const IMPORT_DIALOG_ERROR_UNRECOGNIZED_HEADERS = (headers: string[]) =>
  `Unrecognized column(s): ${headers.join(", ")}. Use the CSV template to see valid columns.`;
export const IMPORT_DIALOG_WARNING_INVALID_NUMBERS = (
  entries: { row: number; field: string }[],
) =>
  `${entries.length} row${entries.length === 1 ? "" : "s"} had a non-numeric value, defaulted to 0 — ${entries
    .map(({ row, field }) => `Row ${row}: ${field}`)
    .join(", ")}`;

export const ENTRIES_VISIBLE_COLUMNS_STORAGE_KEY = "entries-visible-columns";

export const DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS: ExportColumnKey[] = [
  "vehicle_no",
  "date_of_loading",
  "loaded_from",
  "loaded_to",
  "vehicle_qnt",
  "bill_amount",
  "payment_status",
  "toll_status",
];

export const COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
export const COLUMNS_POPOVER_TITLE = "Visible columns";
export const COLUMNS_POPOVER_SEARCH_PLACEHOLDER = "Filter columns...";

export const COLUMN_FILTER_ADD_LABEL = "Filter by column";
export const COLUMN_FILTER_DISCLOSURE_LABEL = "More filters";
export const COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER = "Choose a column";
export const COLUMN_FILTER_VALUE_PLACEHOLDER = "Value";
export const COLUMN_FILTER_APPLY_LABEL = "Add filter";
export const COLUMN_FILTER_REMOVE_LABEL = "Remove filter";
export const COLUMN_FILTER_EXCLUDED_KEYS: ExportColumnKey[] = ["sr_no", "payment_status", "toll_status"];
