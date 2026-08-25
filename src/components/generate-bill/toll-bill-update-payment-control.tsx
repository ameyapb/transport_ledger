"use client";

import { BillUpdatePaymentControl } from "@/components/generate-bill/shared/bill-update-payment-control";
import { updateTollBillPayment } from "@/lib/actions/update-toll-bill-payment";
import { UPDATE_TOLL_BILL_PAYMENT_SUCCESS_MESSAGE } from "@/lib/constants/toll-bill-list";

type TollBillUpdatePaymentControlProps = {
  billId: string;
  onUpdated: () => void;
};

export function TollBillUpdatePaymentControl({ billId, onUpdated }: TollBillUpdatePaymentControlProps) {
  return (
    <BillUpdatePaymentControl
      billId={billId}
      onUpdated={onUpdated}
      updatePayment={updateTollBillPayment}
      successMessage={UPDATE_TOLL_BILL_PAYMENT_SUCCESS_MESSAGE}
    />
  );
}
