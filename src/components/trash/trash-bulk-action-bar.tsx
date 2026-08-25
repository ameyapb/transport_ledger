"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { restoreTrashItems } from "@/lib/actions/restore-trash-item";
import { purgeTrashItems } from "@/lib/actions/purge-trash-item";
import type { TrashItem } from "@/lib/supabase/queries/trash";
import {
  TRASH_BULK_ACTION_BAR_RESTORE_LABEL,
  TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX,
  TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX,
  RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE,
  PURGE_TRASH_ITEMS_SUCCESS_MESSAGE,
  buildTrashBulkSelectionLabel,
} from "@/lib/constants/trash";

export type TrashBulkActionBarProps = {
  selectedItems: TrashItem[];
  onCleared: () => void;
};

export function TrashBulkActionBar({ selectedItems, onCleared }: TrashBulkActionBarProps) {
  const [isPurgeDialogOpen, setIsPurgeDialogOpen] = useState(false);

  if (selectedItems.length === 0) {
    return null;
  }

  const refs = selectedItems.map((item) => ({ id: item.id, source: item.source }));

  async function handleRestore() {
    const result = await restoreTrashItems(refs);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(RESTORE_TRASH_ITEMS_SUCCESS_MESSAGE);
    onCleared();
  }

  async function handlePurgeConfirm() {
    const result = await purgeTrashItems(refs);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(PURGE_TRASH_ITEMS_SUCCESS_MESSAGE);
    onCleared();
  }

  return (
    <div className="flex items-center gap-3 border-b border-border bg-muted/40 px-4 py-2">
      <span className="text-sm text-muted-foreground">{buildTrashBulkSelectionLabel(selectedItems.length)}</span>
      <button type="button" onClick={handleRestore} className="text-sm text-primary hover:underline">
        {TRASH_BULK_ACTION_BAR_RESTORE_LABEL}
      </button>
      <button
        type="button"
        onClick={() => setIsPurgeDialogOpen(true)}
        className="text-sm text-destructive hover:underline"
      >
        {TRASH_BULK_ACTION_BAR_DELETE_PERMANENTLY_LABEL}
      </button>
      <ConfirmDeleteDialog
        open={isPurgeDialogOpen}
        onOpenChange={setIsPurgeDialogOpen}
        onConfirm={handlePurgeConfirm}
        description={`${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_PREFIX} ${selectedItems.length} item(s)${TRASH_TABLE_DELETE_PERMANENTLY_DESCRIPTION_SUFFIX}`}
      />
    </div>
  );
}
