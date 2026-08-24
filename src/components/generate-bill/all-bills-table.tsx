"use client";

import { Fragment, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import { Table, TableBody, TableCell, TableCellMono, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { formatCurrency } from "@/lib/format-currency";
import { formatDisplayDate } from "@/lib/format-date";
import {
  PaymentPromptDialog,
  type PaymentPromptStatus,
  type PaymentPromptSubmitResult,
} from "@/components/shared/payment-prompt-dialog";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { updateRunsheetBillPayment } from "@/lib/actions/update-runsheet-bill-payment";
import { updateTollBillPayment } from "@/lib/actions/update-toll-bill-payment";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { deleteTollBill } from "@/lib/actions/delete-toll-bill";
import {
  GENERIC_BILL_DELETE_SUCCESS_MESSAGE,
  GENERIC_BILL_PAYMENT_UPDATE_SUCCESS_MESSAGE,
  UPDATE_PAYMENT_CONTROL_PLACEHOLDER,
  UPDATE_PAYMENT_ERROR_NO_SELECTION,
  UPDATE_PAYMENT_OPTION_PARTIAL,
  UPDATE_PAYMENT_OPTION_PENDING,
  UPDATE_PAYMENT_OPTION_RECEIVED,
} from "@/lib/constants/statement-of-bills";
import {
  ALL_BILLS_COLLAPSE_LABEL,
  ALL_BILLS_EMPTY_STATE_MESSAGE,
  ALL_BILLS_EXPAND_LABEL,
  ALL_BILLS_LINE_ITEMS_EMPTY_MESSAGE,
  ALL_BILLS_TYPE_LABEL,
} from "@/lib/constants/generate-bill";
import { USER_ROLE_ADMIN, USER_ROLE_USER, type UserRole } from "@/lib/constants/auth";
import type { AllBillsBillType, AllBillsRow } from "@/lib/supabase/queries/all-bills";

const ALL_BILLS_COLUMN_COUNT = 8;

type PendingSelection = typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED;

const PAYMENT_PROMPT_STATUS_BY_SELECTION: Record<
  PendingSelection,
  { promptStatus: PaymentPromptStatus; actionStatus: "Partial Paid" | "Payment Received" }
> = {
  [UPDATE_PAYMENT_OPTION_PARTIAL]: { promptStatus: "partial", actionStatus: "Partial Paid" },
  [UPDATE_PAYMENT_OPTION_RECEIVED]: { promptStatus: "received", actionStatus: "Payment Received" },
};

const UPDATE_PAYMENT_ACTION_BY_BILL_TYPE: Record<AllBillsBillType, typeof updateRunsheetBillPayment> = {
  runsheet: updateRunsheetBillPayment,
  toll: updateTollBillPayment,
};

const DELETE_ACTION_BY_BILL_TYPE: Record<AllBillsBillType, typeof deleteRunsheetBill> = {
  runsheet: deleteRunsheetBill,
  toll: deleteTollBill,
};

function StatusBadge({ status }: { status: string | null }) {
  const bucket = bucketBillingStatus(status ?? "");
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

function AllBillsUpdatePaymentControl({ row, onUpdated }: { row: AllBillsRow; onUpdated: () => void }) {
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);

  function handleSelectionChange(value: string) {
    if (value === UPDATE_PAYMENT_OPTION_PENDING) return;
    setPendingSelection(value as PendingSelection);
  }

  async function handleSubmit(amountReceived: string, paymentDetails: string): Promise<PaymentPromptSubmitResult> {
    if (!pendingSelection) return { success: false, error: UPDATE_PAYMENT_ERROR_NO_SELECTION };

    const result = await UPDATE_PAYMENT_ACTION_BY_BILL_TYPE[row.billType]({
      id: row.id,
      status: PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].actionStatus,
      amountReceived,
      paymentDetails,
    });

    if (!result.success) return result;

    toast.success(GENERIC_BILL_PAYMENT_UPDATE_SUCCESS_MESSAGE);
    onUpdated();
    return result;
  }

  return (
    <>
      <Select value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} onValueChange={handleSelectionChange}>
        <SelectTrigger className="h-7 w-40 text-xs" aria-label={UPDATE_PAYMENT_CONTROL_PLACEHOLDER}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UPDATE_PAYMENT_CONTROL_PLACEHOLDER} disabled>
            {UPDATE_PAYMENT_CONTROL_PLACEHOLDER}
          </SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PENDING}>{UPDATE_PAYMENT_OPTION_PENDING}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_PARTIAL}>{UPDATE_PAYMENT_OPTION_PARTIAL}</SelectItem>
          <SelectItem value={UPDATE_PAYMENT_OPTION_RECEIVED}>{UPDATE_PAYMENT_OPTION_RECEIVED}</SelectItem>
        </SelectContent>
      </Select>

      {pendingSelection && (
        <PaymentPromptDialog
          open
          onOpenChange={(open) => {
            if (!open) setPendingSelection(null);
          }}
          status={PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].promptStatus}
          onSubmit={handleSubmit}
        />
      )}
    </>
  );
}

function AllBillsDeleteButton({ row, onDeleted }: { row: AllBillsRow; onDeleted: () => void }) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const billLabel = row.billLabel || "this bill";

  async function handleConfirm() {
    const result = await DELETE_ACTION_BY_BILL_TYPE[row.billType]({ id: row.id });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(GENERIC_BILL_DELETE_SUCCESS_MESSAGE);
    onDeleted();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${billLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${billLabel}"? This bill will be soft-deleted.`}
      />
    </>
  );
}

type AllBillsTableProps = {
  rows: AllBillsRow[];
  currentUserRole: UserRole | null;
  onRowChanged: () => void;
};

export function AllBillsTable({ rows, currentUserRole, onRowChanged }: AllBillsTableProps) {
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const canUpdatePayment = currentUserRole === USER_ROLE_ADMIN || currentUserRole === USER_ROLE_USER;
  const canDelete = currentUserRole === USER_ROLE_ADMIN;

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead />
              <TableHead>Bill No.</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Payment Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={ALL_BILLS_COLUMN_COUNT} className="py-8 text-center text-muted-foreground">
                  {ALL_BILLS_EMPTY_STATE_MESSAGE}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => {
                const isExpanded = expandedRowId === row.id;
                return (
                  <Fragment key={row.id}>
                    <TableRow className="border-b-border hover:bg-white/3">
                      <TableCell>
                        <button
                          type="button"
                          aria-label={isExpanded ? ALL_BILLS_COLLAPSE_LABEL : ALL_BILLS_EXPAND_LABEL}
                          onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                          className="flex size-6 items-center justify-center text-muted-foreground hover:text-foreground"
                        >
                          {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        </button>
                      </TableCell>
                      <TableCell>{row.billLabel}</TableCell>
                      <TableCell>{ALL_BILLS_TYPE_LABEL[row.billType]}</TableCell>
                      <TableCell>{formatDisplayDate(row.billDate)}</TableCell>
                      <TableCell>{row.supplierName ?? ""}</TableCell>
                      <TableCellMono className="text-right">{formatCurrency(row.totalAmount)}</TableCellMono>
                      <TableCell>
                        <StatusBadge status={row.paymentStatus} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canUpdatePayment && <AllBillsUpdatePaymentControl row={row} onUpdated={onRowChanged} />}
                          {canDelete && <AllBillsDeleteButton row={row} onDeleted={onRowChanged} />}
                        </div>
                      </TableCell>
                    </TableRow>
                    {isExpanded && (
                      <TableRow className="border-b-border">
                        <TableCell colSpan={ALL_BILLS_COLUMN_COUNT} className="bg-muted/30 py-3">
                          {row.lineItems.length === 0 ? (
                            <p className="text-sm text-muted-foreground">{ALL_BILLS_LINE_ITEMS_EMPTY_MESSAGE}</p>
                          ) : (
                            <ul className="flex flex-col gap-1 text-sm">
                              {row.lineItems.map((item) => (
                                <li key={item.id} className="flex justify-between gap-4">
                                  <span>{item.description}</span>
                                  <span className="font-mono">{formatCurrency(item.amount)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
