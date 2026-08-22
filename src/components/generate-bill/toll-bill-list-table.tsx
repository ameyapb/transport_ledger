"use client";

import Link from "next/link";
import { FileDown } from "lucide-react";
import { Table, TableBody, TableCell, TableCellMono, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import { formatBillPeriod } from "@/lib/bill-period";
import { downloadBlob } from "@/lib/utils";
import { tollBillListToCsv } from "@/lib/toll-bill/toll-bill-list-csv";
import {
  EXPORT_TOLL_BILL_LIST_CSV_FILE_BASENAME,
  TOLL_BILL_LIST_EDIT_LABEL,
  TOLL_BILL_LIST_EMPTY_STATE_MESSAGE,
  TOLL_BILL_LIST_EXPORT_CSV_LABEL,
  TOLL_BILL_LIST_VIEW_PRINT_LABEL,
} from "@/lib/constants/toll-bill-list";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import { TollBillUpdatePaymentControl } from "@/components/generate-bill/toll-bill-update-payment-control";
import { TollBillDeleteButton } from "@/components/generate-bill/toll-bill-delete-button";
import type { TollBillListRow } from "@/lib/supabase/queries/toll-bills";

const TOLL_BILL_LIST_COLUMN_COUNT = 8;

function handleExportCsv(rows: TollBillListRow[]) {
  const csv = tollBillListToCsv(rows);
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${EXPORT_TOLL_BILL_LIST_CSV_FILE_BASENAME}.csv`);
}

function StatusBadge({ status }: { status: string | null }) {
  const bucket = bucketBillingStatus(status ?? "");
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

type TollBillListTableProps = {
  rows: TollBillListRow[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

export function TollBillListTable({ rows, currentUserRole, onRowChanged }: TollBillListTableProps) {
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-end">
        <Button type="button" variant="outline" onClick={() => handleExportCsv(rows)} disabled={rows.length === 0}>
          <FileDown className="size-4" />
          {TOLL_BILL_LIST_EXPORT_CSV_LABEL}
        </Button>
      </div>
      <div className="border border-border bg-card">
        <div className="overflow-x-auto">
          <Table className="min-w-225">
            <TableHeader>
              <TableRow className="border-b-border-strong hover:bg-transparent">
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
                  <TableCell colSpan={TOLL_BILL_LIST_COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
                    {TOLL_BILL_LIST_EMPTY_STATE_MESSAGE}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                    <TableCell>{row.bill_no ?? ""}</TableCell>
                    <TableCell>{formatDisplayDate(row.bill_date)}</TableCell>
                    <TableCell>{row.supplier_name ?? ""}</TableCell>
                    <TableCell>{row.site_label ?? ""}</TableCell>
                    <TableCell>{formatBillPeriod(row.period_from, row.period_to)}</TableCell>
                    <TableCellMono className="text-right">{formatCurrency(row.total_amount)}</TableCellMono>
                    <TableCell>
                      <StatusBadge status={row.payment_status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {canUpdatePayment && <TollBillUpdatePaymentControl billId={row.id} onUpdated={onRowChanged} />}
                        {canDelete && (
                          <TollBillDeleteButton
                            billId={row.id}
                            billLabel={row.bill_no || "this bill"}
                            onDeleted={onRowChanged}
                          />
                        )}
                        <Link href={`/generate-bill/toll-bill/${row.id}/print`} className="text-sm text-primary hover:underline">
                          {TOLL_BILL_LIST_VIEW_PRINT_LABEL}
                        </Link>
                        <Link href={`/generate-bill/toll-bill/${row.id}/edit`} className="text-sm text-primary hover:underline">
                          {TOLL_BILL_LIST_EDIT_LABEL}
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
    </div>
  );
}
