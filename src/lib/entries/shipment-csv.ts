import Papa from "papaparse";
import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import type { ExportRow } from "./build-export-rows";

const CSV_LABEL_BY_KEY = new Map(EXPORT_COLUMNS.map((column) => [column.key, column.label]));
const KNOWN_COLUMN_LABELS = new Set(EXPORT_COLUMNS.map((column) => column.label));

export function shipmentsToCsv(rows: ExportRow[], columnKeys: ExportColumnKey[]): string {
  const labels = columnKeys.map((key) => CSV_LABEL_BY_KEY.get(key) ?? key);
  const labeledRows = rows.map((row) => {
    const labeled: Record<string, string | number> = {};
    for (const key of columnKeys) {
      labeled[CSV_LABEL_BY_KEY.get(key) ?? key] = row[key];
    }
    return labeled;
  });

  const csv = Papa.unparse(labeledRows, { columns: labels, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseShipmentCsv(fileText: string): {
  rows: Record<string, string>[];
  errors: string[];
} {
  const cleanText = stripBom(fileText);
  const parsed = Papa.parse<Record<string, string>>(cleanText, {
    header: true,
    skipEmptyLines: true,
    delimiter: ",",
  });

  if (parsed.errors.length > 0) {
    return { rows: [], errors: parsed.errors.map((error) => error.message) };
  }

  const firstRowKeys = Object.keys(parsed.data[0] || {});
  if (firstRowKeys.length === 0 || !firstRowKeys.some((key) => KNOWN_COLUMN_LABELS.has(key.trim()))) {
    return { rows: [], errors: ["No recognizable header row found."] };
  }

  return { rows: parsed.data, errors: [] };
}
