"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocRow } from "@/lib/actions/delete-doc-row";

const DELETE_DOC_ROW_SUCCESS_MESSAGE = "Row deleted";

type DeleteDocRowButtonProps = {
  rowId: string;
  rowLabel: string;
};

export function DeleteDocRowButton({ rowId, rowLabel }: DeleteDocRowButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocRow({ rowId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_ROW_SUCCESS_MESSAGE);
    router.refresh();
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
