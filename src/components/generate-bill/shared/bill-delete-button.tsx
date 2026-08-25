"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";

type DeleteBillResult = { success: true } | { success: false; error: string };

type BillDeleteButtonProps = {
  billId: string;
  billLabel: string;
  onDeleted: () => void;
  deleteBill: (args: { id: string }) => Promise<DeleteBillResult>;
  successMessage: string;
};

export function BillDeleteButton({ billId, billLabel, onDeleted, deleteBill, successMessage }: BillDeleteButtonProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteBill({ id: billId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(successMessage);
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
