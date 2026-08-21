import { bucketBillingStatus } from "@/lib/constants/status";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnFilterType,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

const STATEMENT_OF_BILLS_SEARCH_FIELDS: (keyof StatementOfBillRow)[] = [
  "bill_no",
  "tanker_no",
  "from_location",
  "to_location",
  "product",
  "party_name",
  "lr_runsheet_no",
];

export type StatementOfBillColumnFilter = {
  columnKey: StatementOfBillColumnKey;
  type: StatementOfBillColumnFilterType;
  value: string;
};

export type StatementOfBillFilterCriteria = {
  search: string;
  columnFilters: StatementOfBillColumnFilter[];
  dateFrom?: string;
  dateTo?: string;
  tankerNo?: string;
};

function matchesSearch(row: StatementOfBillRow, search: string): boolean {
  const normalized = search.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return STATEMENT_OF_BILLS_SEARCH_FIELDS.some((field) =>
    String(row[field] ?? "").toLowerCase().includes(normalized),
  );
}

function matchesTankerNo(row: StatementOfBillRow, tankerNo: string | undefined): boolean {
  if (!tankerNo) return true;
  return row.tanker_no === tankerNo;
}

function resolveColumnFieldValue(row: StatementOfBillRow, columnKey: StatementOfBillColumnKey): string {
  const column = STATEMENT_OF_BILLS_COLUMNS.find((candidate) => candidate.key === columnKey);
  if (!column) return "";
  return String(row[column.field] ?? "");
}

function matchesTextFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  const normalized = filter.value.trim().toLowerCase();
  if (normalized.length === 0) return true;
  return resolveColumnFieldValue(row, filter.columnKey).toLowerCase().includes(normalized);
}

function matchesEnumFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  if (filter.value.length === 0) return true;
  return bucketBillingStatus(resolveColumnFieldValue(row, filter.columnKey)) === filter.value;
}

const COLUMN_FILTER_MATCHERS: Record<
  StatementOfBillColumnFilterType,
  (row: StatementOfBillRow, filter: StatementOfBillColumnFilter) => boolean
> = {
  text: matchesTextFilter,
  enum: matchesEnumFilter,
  "date-range": matchesTextFilter,
};

function matchesColumnFilter(row: StatementOfBillRow, filter: StatementOfBillColumnFilter): boolean {
  return COLUMN_FILTER_MATCHERS[filter.type](row, filter);
}

function resolveEffectiveDate(row: StatementOfBillRow): string | null {
  return row.loading_date ?? row.bill_date;
}

function matchesDateRange(row: StatementOfBillRow, dateFrom: string | undefined, dateTo: string | undefined): boolean {
  if (!dateFrom && !dateTo) return true;
  const effectiveDate = resolveEffectiveDate(row);
  if (!effectiveDate) return false;
  if (dateFrom && effectiveDate < dateFrom) return false;
  if (dateTo && effectiveDate > dateTo) return false;
  return true;
}

export function filterStatementOfBills(
  rows: StatementOfBillRow[],
  criteria: StatementOfBillFilterCriteria,
): StatementOfBillRow[] {
  return rows.filter(
    (row) =>
      matchesSearch(row, criteria.search) &&
      matchesTankerNo(row, criteria.tankerNo) &&
      matchesDateRange(row, criteria.dateFrom, criteria.dateTo) &&
      criteria.columnFilters.every((filter) => matchesColumnFilter(row, filter)),
  );
}
