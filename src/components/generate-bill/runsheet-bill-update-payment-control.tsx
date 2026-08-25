"use client";

import { BillUpdatePaymentControl } from "@/components/generate-bill/shared/bill-update-payment-control";
import { updateRunsheetBillPayment } from "@/lib/actions/update-runsheet-bill-payment";
import { UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type RunsheetBillUpdatePaymentControlProps = {
  billId: string;
  onUpdated: () => void;
};

export function RunsheetBillUpdatePaymentControl({ billId, onUpdated }: RunsheetBillUpdatePaymentControlProps) {
  return (
    <BillUpdatePaymentControl
      billId={billId}
      onUpdated={onUpdated}
      updatePayment={updateRunsheetBillPayment}
      successMessage={UPDATE_RUNSHEET_BILL_PAYMENT_SUCCESS_MESSAGE}
    />
  );
}
