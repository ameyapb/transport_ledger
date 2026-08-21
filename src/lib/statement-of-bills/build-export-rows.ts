import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import { filterStatementOfBills, type StatementOfBillFilterCriteria } from "./filter-statement-of-bills";
import { formatCurrency } from "@/lib/format-currency";
import { bucketBillingStatus, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export type StatementOfBillExportRow = Partial<Record<StatementOfBillColumnKey, string>>;

export function filterStatementOfBillsForExport(
  rows: StatementOfBillRow[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillRow[] {
  return filterStatementOfBills(rows, criteria);
}

function formatExportCellValue(row: StatementOfBillRow, columnKey: StatementOfBillColumnKey): string {
  const column = STATEMENT_OF_BILLS_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column) return "";

  const rawValue = row[column.field];

  if (column.kind === "money") return formatCurrency((rawValue as number | null) ?? null);
  if (column.kind === "enum") return BILLING_STATUS_LABEL[bucketBillingStatus(String(rawValue ?? ""))];
  return rawValue === null || rawValue === undefined ? "" : String(rawValue);
}

export function buildStatementOfBillExportRows(
  rows: StatementOfBillRow[],
  selectedColumnKeys: StatementOfBillColumnKey[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillExportRow[] {
  const filtered = filterStatementOfBillsForExport(rows, criteria);

  return filtered.map((row) => {
    const exportRow: StatementOfBillExportRow = {};
    for (const columnKey of selectedColumnKeys) {
      exportRow[columnKey] = formatExportCellValue(row, columnKey);
    }
    return exportRow;
  });
}
