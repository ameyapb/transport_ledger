"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableCellMono,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnDefinition,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { StatementOfBillUpdatePaymentControl } from "./statement-of-bill-update-payment-control";
import { DeleteStatementOfBillRowButton } from "./delete-statement-of-bill-row-button";
import { cn } from "@/lib/utils";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

const EMPTY_STATE_MESSAGE = "No Statement of Bills rows match the current filters.";

type StatementOfBillsTableProps = {
  rows: StatementOfBillRow[];
  visibleColumnKeys: StatementOfBillColumnKey[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

function isRightAligned(definition: StatementOfBillColumnDefinition): boolean {
  return definition.kind === "number" || definition.kind === "money";
}

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

function renderCellContent(row: StatementOfBillRow, definition: StatementOfBillColumnDefinition) {
  const rawValue = row[definition.field];

  if (definition.kind === "date") return formatDisplayDate(rawValue as string | null);
  if (definition.kind === "money") return formatCurrency((rawValue as number | null) ?? 0);
  if (definition.kind === "enum") return <StatusBadge status={String(rawValue ?? "")} />;
  return rawValue ?? "";
}

export function StatementOfBillsTable({
  rows,
  visibleColumnKeys,
  currentUserRole,
  onRowChanged,
}: StatementOfBillsTableProps) {
  const renderColumns = STATEMENT_OF_BILLS_COLUMNS.filter((column) => visibleColumnKeys.includes(column.key));
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;
  const showActionsColumn = canUpdatePayment || canDelete;

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {renderColumns.map((column) => (
                <TableHead
                  key={column.key}
                  className={cn(
                    "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    isRightAligned(column) && "text-right",
                  )}
                >
                  {column.label}
                </TableHead>
              ))}
              {showActionsColumn && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  Actions
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={renderColumns.length + (showActionsColumn ? 1 : 0)}
                  className="py-8 text-center text-muted-foreground"
                >
                  {EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                  {renderColumns.map((column) => {
                    const alignRight = isRightAligned(column);
                    const CellComponent = alignRight ? TableCellMono : TableCell;
                    return (
                      <CellComponent key={column.key} className={cn(alignRight && "text-right")}>
                        {renderCellContent(row, column)}
                      </CellComponent>
                    );
                  })}
                  {showActionsColumn && (
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canUpdatePayment && (
                          <StatementOfBillUpdatePaymentControl rowId={row.id} onUpdated={onRowChanged} />
                        )}
                        {canDelete && (
                          <DeleteStatementOfBillRowButton
                            rowId={row.id}
                            rowLabel={row.bill_no ?? row.id}
                            onDeleted={onRowChanged}
                          />
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
