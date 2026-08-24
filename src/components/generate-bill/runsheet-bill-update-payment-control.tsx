"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  PaymentPromptDialog,
  type PaymentPromptStatus,
  type PaymentPromptSubmitResult,
} from "@/components/shared/payment-prompt-dialog";
import {
  updateRunsheetBillPayment,
  type UpdateRunsheetBillPaymentStatus,
} from "@/lib/actions/update-runsheet-bill-payment";
import {
  UPDATE_PAYMENT_CONTROL_PLACEHOLDER,
  UPDATE_PAYMENT_ERROR_NO_SELECTION,
  UPDATE_PAYMENT_OPTION_PARTIAL,
  UPDATE_PAYMENT_OPTION_PENDING,
  UPDATE_PAYMENT_OPTION_RECEIVED,
} from "@/lib/constants/statement-of-bills";
import { UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type PendingSelection = typeof UPDATE_PAYMENT_OPTION_PARTIAL | typeof UPDATE_PAYMENT_OPTION_RECEIVED;

const PAYMENT_PROMPT_STATUS_BY_SELECTION: Record<
  PendingSelection,
  { promptStatus: PaymentPromptStatus; actionStatus: UpdateRunsheetBillPaymentStatus }
> = {
  [UPDATE_PAYMENT_OPTION_PARTIAL]: { promptStatus: "partial", actionStatus: "Partial Paid" },
  [UPDATE_PAYMENT_OPTION_RECEIVED]: { promptStatus: "received", actionStatus: "Payment Received" },
};

type RunsheetBillUpdatePaymentControlProps = {
  billId: string;
  onUpdated: () => void;
};

export function RunsheetBillUpdatePaymentControl({ billId, onUpdated }: RunsheetBillUpdatePaymentControlProps) {
  const [pendingSelection, setPendingSelection] = useState<PendingSelection | null>(null);

  function handleSelectionChange(value: string) {
    if (value === UPDATE_PAYMENT_OPTION_PENDING) return;
    setPendingSelection(value as PendingSelection);
  }

  async function handleSubmit(amountReceived: string, paymentDetails: string): Promise<PaymentPromptSubmitResult> {
    if (!pendingSelection) return { success: false, error: UPDATE_PAYMENT_ERROR_NO_SELECTION };

    const result = await updateRunsheetBillPayment({
      id: billId,
      status: PAYMENT_PROMPT_STATUS_BY_SELECTION[pendingSelection].actionStatus,
      amountReceived,
      paymentDetails,
    });

    if (!result.success) return result;

    toast.success(UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE);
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
