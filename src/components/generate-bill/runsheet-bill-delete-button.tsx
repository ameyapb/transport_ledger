"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteRunsheetBill } from "@/lib/actions/delete-runsheet-bill";
import { DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE } from "@/lib/constants/runsheet-bill-list";

type RunsheetBillDeleteButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
};

export function RunsheetBillDeleteButton({ billId, billLabel, onDeleted }: RunsheetBillDeleteButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteRunsheetBill({ id: billId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_RUNSHEET_BILL_SUCCESS_MESSAGE);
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
