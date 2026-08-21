import Papa from "papaparse";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillExportRow } from "./build-export-rows";

const CSV_LABEL_BY_KEY = new Map(STATEMENT_OF_BILLS_COLUMNS.map((column) => [column.key, column.label]));

export function statementOfBillsToCsv(
  rows: StatementOfBillExportRow[],
  columnKeys: StatementOfBillColumnKey[],
): string {
  const labels = columnKeys.map((key) => CSV_LABEL_BY_KEY.get(key) ?? key);
  const labeledRows = rows.map((row) => {
    const labeled: Record<string, string> = {};
    for (const key of columnKeys) {
      labeled[CSV_LABEL_BY_KEY.get(key) ?? key] = row[key] ?? "";
    }
    return labeled;
  });

  const csv = Papa.unparse(labeledRows, { columns: labels, quotes: true, header: true });
  return Papa.BYTE_ORDER_MARK + csv;
}
