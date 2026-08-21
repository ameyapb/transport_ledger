"use client";

import { useMemo, useState } from "react";
import { StatementOfBillsToolbar, STATEMENT_OF_BILLS_STATUS_FILTER_ALL, type StatementOfBillsStatusFilterValue } from "./statement-of-bills-toolbar";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { StatementOfBillsAddRowDialog } from "./statement-of-bills-add-row-dialog";
import { Button } from "@/components/ui/button";
import { filterStatementOfBills } from "@/lib/statement-of-bills/filter-statement-of-bills";
import { DEFAULT_VISIBLE_STATEMENT_OF_BILLS_COLUMN_KEYS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import { ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL } from "@/lib/constants/statement-of-bills";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

export const STATEMENT_OF_BILLS_VISIBLE_COLUMNS_STORAGE_KEY = "statement-of-bills-visible-columns";

type StatementOfBillsSectionProps = {
  rows: StatementOfBillRow[];
  currentUserRole: UserRole | null;
  onRowAdded?: () => void;
};

export function StatementOfBillsSection({ rows, currentUserRole, onRowAdded }: StatementOfBillsSectionProps) {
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
  const [addRowDialogOpen, setAddRowDialogOpen] = useState(false);

  const canAddRow = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;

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
      <div className="flex items-center justify-between gap-4">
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
        {canAddRow && (
          <Button onClick={() => setAddRowDialogOpen(true)}>{ADD_STATEMENT_OF_BILL_ROW_BUTTON_LABEL}</Button>
        )}
      </div>

      <StatementOfBillsTable rows={filteredRows} visibleColumnKeys={visibleColumnKeys} />

      <StatementOfBillsAddRowDialog
        open={addRowDialogOpen}
        onOpenChange={setAddRowDialogOpen}
        onRowAdded={() => onRowAdded?.()}
      />
    </div>
  );
}
