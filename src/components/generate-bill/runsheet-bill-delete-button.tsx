"use client";

import { BillDeleteButton } from "@/components/generate-bill/shared/bill-delete-button";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type RunsheetBillDeleteButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
};

export function RunsheetBillDeleteButton({ billId, billLabel, onDeleted }: RunsheetBillDeleteButtonProps) {
  return (
    <BillDeleteButton
      billId={billId}
      billLabel={billLabel}
      onDeleted={onDeleted}
      deleteBill={deleteRunsheetBill}
      successMessage={DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE}
    />
  );
}
