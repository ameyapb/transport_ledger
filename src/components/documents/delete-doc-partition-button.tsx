"use client";

import { useState, type SyntheticEvent } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { deleteDocPartition } from "@/lib/actions/delete-doc-partition";

const DELETE_DOC_PARTITION_SUCCESS_MESSAGE = "Partition deleted";

type DeleteDocPartitionButtonProps = {
  partitionId: string;
  partitionLabel: string;
  onDeleted: () => void;
};

export function DeleteDocPartitionButton({ partitionId, partitionLabel, onDeleted }: DeleteDocPartitionButtonProps) {
  const router = useRouter();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  async function handleConfirm() {
    const result = await deleteDocPartition({ partitionId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(DELETE_DOC_PARTITION_SUCCESS_MESSAGE);
    onDeleted();
    router.refresh();
  }

  function openDialog(event: SyntheticEvent) {
    event.stopPropagation();
    setIsDialogOpen(true);
  }

  return (
    <>
      {/* Not a <button>: this is nested inside TabsTrigger, which is itself a native button, and buttons cannot contain buttons. */}
      <span
        role="button"
        tabIndex={0}
        aria-label={`Delete ${partitionLabel}`}
        onClick={openDialog}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openDialog(event);
          }
        }}
        className="flex size-5 items-center justify-center text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="size-3" />
      </span>
      <ConfirmDeleteDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onConfirm={handleConfirm}
        description={`Delete "${partitionLabel}"? This partition and its columns/rows will be hidden; existing data is kept but no longer shown anywhere in Documents.`}
      />
    </>
  );
}
