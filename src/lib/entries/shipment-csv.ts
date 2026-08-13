import Papa from "papaparse";
import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import { IMPORTABLE_SHIPMENT_FORM_FIELDS } from "./import-dedup";
import { IMPORT_DIALOG_ERROR_UNRECOGNIZED_HEADERS } from "@/lib/constants/entries-filter";
import type { ExportRow } from "./build-export-rows";

const CSV_LABEL_BY_KEY = new Map(EXPORT_COLUMNS.map((column) => [column.key, column.label]));
const KNOWN_COLUMN_LABELS = new Set(EXPORT_COLUMNS.map((column) => column.label));
const IMPORTABLE_FORM_FIELD_SET = new Set<string>(IMPORTABLE_SHIPMENT_FORM_FIELDS);
const KNOWN_IMPORTABLE_COLUMN_LABELS = new Set(
  EXPORT_COLUMNS.filter((column) => IMPORTABLE_FORM_FIELD_SET.has(column.field)).map((column) => column.label),
);

export function shipmentsToCsv(rows: ExportRow[], columnKeys: ExportColumnKey[]): string {
  const labels = columnKeys.map((key) => CSV_LABEL_BY_KEY.get(key) ?? key);
  const labeledRows = rows.map((row) => {
    const labeled: Record<string, string | number> = {};
    for (const key of columnKeys) {
      labeled[CSV_LABEL_BY_KEY.get(key) ?? key] = row[key] ?? "";
    }
    return labeled;
  });

  const csv = Papa.unparse(labeledRows, { columns: labels, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function looksLikeHeaderRow(row: string[]): boolean {
  return row.some((cell) => KNOWN_COLUMN_LABELS.has(cell.trim()));
}

export function validateCsvHeaders(headerRow: string[]): { unrecognized: string[] } {
  const unrecognized = headerRow
    .map((header) => header.trim())
    .filter((header) => !KNOWN_IMPORTABLE_COLUMN_LABELS.has(header));
  return { unrecognized };
}

export function parseShipmentCsv(fileText: string): {
  rows: Record<string, string>[];
  errors: string[];
} {
  const cleanText = stripBom(fileText);
  const withoutHeaderDetection = Papa.parse<string[]>(cleanText, { skipEmptyLines: true, delimiter: "," });

  if (withoutHeaderDetection.errors.length > 0) {
    return { rows: [], errors: withoutHeaderDetection.errors.map((error) => error.message) };
  }

  const [firstRow] = withoutHeaderDetection.data;
  if (!firstRow || !looksLikeHeaderRow(firstRow)) {
    return { rows: [], errors: ["No recognizable header row found."] };
  }

  const { unrecognized } = validateCsvHeaders(firstRow);
  if (unrecognized.length > 0) {
    return { rows: [], errors: [IMPORT_DIALOG_ERROR_UNRECOGNIZED_HEADERS(unrecognized)] };
  }

  const parsed = Papa.parse<Record<string, string>>(cleanText, {
    header: true,
    skipEmptyLines: true,
    delimiter: ",",
  });

  return { rows: parsed.data, errors: parsed.errors.map((error) => error.message) };
}
