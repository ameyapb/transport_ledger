"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteStatementOfBillRow } from "@/lib/actions/delete-statement-of-bill-row";
import { DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE } from "@/lib/constants/statement-of-bills";

type DeleteStatementOfBillRowButtonProps = {
  rowId: string;
  rowLabel: string;
  onDeleted: () => void;
};

export function DeleteStatementOfBillRowButton({ rowId, rowLabel, onDeleted }: DeleteStatementOfBillRowButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteStatementOfBillRow({ id: rowId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE);
    onDeleted();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${rowLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3.5" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${rowLabel}"? This row will be soft-deleted.`}
      />
    </>
  );
}
