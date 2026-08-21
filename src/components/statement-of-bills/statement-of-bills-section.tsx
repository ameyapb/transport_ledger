"use client";

import { useMemo, useState } from "react";
import { StatementOfBillsToolbar, STATEMENT_OF_BILLS_STATUS_FILTER_ALL, type StatementOfBillsStatusFilterValue } from "./statement-of-bills-toolbar";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { filterStatementOfBills } from "@/lib/statement-of-bills/filter-statement-of-bills";
import { DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export const STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY = "statement-of-bills-visible-columns";

type StatementOfBillsSectionProps = {
  rows: StatementOfBillRow[];
};

export function StatementOfBillsSection({ rows }: StatementOfBillsSectionProps) {
  const [search, setSearch] = useState("");
  const [tankerNoFilter, setTankerNoFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<StatementOfBillsStatusFilterValue>(
    STATEMENT_OF_BILLS_STATUS_FILTER_ALL,
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<StatementOfBillColumnKey[]>(
    STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY,
    DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS,
  );

  const knownTankerNos = useMemo(
    () => Array.from(new Set(rows.map((row) => row.tanker_no).filter((value): value is string => Boolean(value)))),
    [rows],
  );

  const filteredRows = useMemo(
    () =>
      filterStatementOfBills(rows, {
        search,
        columnFilters:
          paymentStatusFilter === STATEMENT_OF_BILLS_STATUS_FILTER_ALL
            ? []
            : [{ columnKey: "payment_status", type: "enum", value: paymentStatusFilter }],
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        tankerNo: tankerNoFilter || undefined,
      }),
    [rows, search, paymentStatusFilter, dateFrom, dateTo, tankerNoFilter],
  );

  return (
    <div className="flex flex-col gap-4">
      <StatementOfBillsToolbar
        search={search}
        onSearchChange={setSearch}
        tankerNoFilter={tankerNoFilter}
        onTankerNoFilterChange={setTankerNoFilter}
        knownTankerNos={knownTankerNos}
        paymentStatusFilter={paymentStatusFilter}
        onPaymentStatusFilterChange={setPaymentStatusFilter}
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateRangeChange={({ dateFrom: nextFrom, dateTo: nextTo }) => {
          setDateFrom(nextFrom);
          setDateTo(nextTo);
        }}
        visibleColumnKeys={visibleColumnKeys}
        onVisibleColumnKeysChange={setVisibleColumnKeys}
      />

      <StatementOfBillsTable rows={filteredRows} visibleColumnKeys={visibleColumnKeys} />
    </div>
  );
}
