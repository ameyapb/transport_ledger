"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";

const DELETE_DOC_COLUMN_SUCCESS_MESSAGE = "Column deleted";

type DeleteDocColumnButtonProps = {
  columnId: string;
  columnLabel: string;
};

export function DeleteDocColumnButton({ columnId, columnLabel }: DeleteDocColumnButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocColumn({ columnId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_COLUMN_SUCCESS_MESSAGE);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${columnLabel}`}
        onClick={() => setIsDialogOpen(true)}
        className="flex size-5 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3" />
      </button>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${columnLabel}"? This column will be soft-deleted; existing cell values in this column are kept but hidden.`}
      />
    </>
  );
}
