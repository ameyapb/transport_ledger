"use client";

import Link from "next/link";
import { Table, TableBody, TableCell, TableCellMono, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatRunsheetBillPeriod } from "@/lib/runsheet-bill/format-runsheet-bill-period";
import {
  RUNSHEET_BILL_LIST_EDIT_LABEL,
  RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE,
  RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL,
} from "@/lib/constants/runsheet-bill-list";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { RunsheetBillUpdatePaymentControl } from "@/components/generate-bill/runsheet-bill-update-payment-control";
import { RunsheetBillDeleteButton } from "@/components/generate-bill/runsheet-bill-delete-button";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";

const RUNSHEET_BILL_LIST_COLUMN_COUNT = 9;

function StatusBadge({ status }: { status: string | null }) {
  const bucket = bucketBillingStatus(status ?? "");
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

type RunsheetBillListTableProps = {
  rows: RunsheetBillListRow[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

export function RunsheetBillListTable({ rows, currentUserRole, onRowChanged }: RunsheetBillListTableProps) {
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;
  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead>IOCL Bill No.</TableHead>
              <TableHead>Bill No.</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Site</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Payment Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={RUNSHEET_BILL_LIST_COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
                  {RUNSHEET_BILL_LIST_EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                  <TableCell>{row.iocl_bill_number ?? ""}</TableCell>
                  <TableCell>{row.bill_no ?? ""}</TableCell>
                  <TableCell>{formatDisplayDate(row.bill_date)}</TableCell>
                  <TableCell>{row.supplier_name ?? ""}</TableCell>
                  <TableCell>{row.site_label ?? ""}</TableCell>
                  <TableCell>{formatRunsheetBillPeriod(row.period_from, row.period_to)}</TableCell>
                  <TableCellMono className="text-right">{formatCurrency(row.total_amount)}</TableCellMono>
                  <TableCell>
                    <StatusBadge status={row.payment_status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {canUpdatePayment && (
                        <RunsheetBillUpdatePaymentControl billId={row.id} onUpdated={onRowChanged} />
                      )}
                      {canDelete && (
                        <RunsheetBillDeleteButton
                          billId={row.id}
                          billLabel={row.iocl_bill_number || row.bill_no || "this bill"}
                          onDeleted={onRowChanged}
                        />
                      )}
                      <Link href={`/generate-bill/runsheet-bill/${row.id}/print`} className="text-sm text-primary hover:underline">
                        {RUNSHEET_BILL_LIST_VIEW_PRINT_LABEL}
                      </Link>
                      <Link href={`/generate-bill/runsheet-bill/${row.id}/edit`} className="text-sm text-primary hover:underline">
                        {RUNSHEET_BILL_LIST_EDIT_LABEL}
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
