"use client";

import { BillDeleteButton } from "@/components/generate-bill/shared/bill-delete-button";
import { deleteTollBill } from "@/lib/actions/delete-toll-bill";
import { DELETE_TOLL_BILL_SUCCESS_MESSAGE } from "@/lib/constants/toll-bill-list";

type TollBillDeleteButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
};

export function TollBillDeleteButton({ billId, billLabel, onDeleted }: TollBillDeleteButtonProps) {
  return (
    <BillDeleteButton
      billId={billId}
      billLabel={billLabel}
      onDeleted={onDeleted}
      deleteBill={deleteTollBill}
      successMessage={DELETE_TOLL_BILL_SUCCESS_MESSAGE}
    />
  );
}
