"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteDialog } from "@/components/shared/confirm-delete-dialog";
import { DOC_MANAGE_DIALOG_CLOSE_LABEL, DOC_MANAGE_DIALOG_EMPTY_MESSAGE } from "@/lib/constants/documents";

type ManageEntitiesDialogEntity = {
  id: string;
  label: string;
  meta?: string;
};

type ManageEntitiesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  entities: ManageEntitiesDialogEntity[];
  entityNoun: string;
  onDelete: (id: string) => Promise<{ success: true } | { success: false; error: string }>;
  onDeleted?: (id: string) => void;
};

export function ManageEntitiesDialog({
  open,
  onOpenChange,
  title,
  entities,
  entityNoun,
  onDelete,
  onDeleted,
}: ManageEntitiesDialogProps) {
  const router = useRouter();
  const [pendingDeleteEntity, setPendingDeleteEntity] = useState<ManageEntitiesDialogEntity | null>(null);

  async function handleConfirmDelete() {
    if (!pendingDeleteEntity) return;
    const entity = pendingDeleteEntity;
    const result = await onDelete(entity.id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(`${entity.label} deleted`);
    onDeleted?.(entity.id);
    router.refresh();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[22rem] overflow-y-auto">
            {entities.length === 0 ? (
              <p className="py-4 text-center text-[13px] text-muted-foreground">{DOC_MANAGE_DIALOG_EMPTY_MESSAGE}</p>
            ) : (
              entities.map((entity) => (
                <div
                  key={entity.id}
                  className="flex items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate text-[13px]">{entity.label}</span>
                    {entity.meta && (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 font-mono text-[10.5px] text-muted-foreground uppercase">
                        {entity.meta}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${entity.label}`}
                    onClick={() => setPendingDeleteEntity(entity)}
                    className="flex size-6 shrink-0 items-center justify-center text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {DOC_MANAGE_DIALOG_CLOSE_LABEL}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDeleteDialog
        open={pendingDeleteEntity !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingDeleteEntity(null);
        }}
        onConfirm={handleConfirmDelete}
        description={
          pendingDeleteEntity
            ? `Delete "${pendingDeleteEntity.label}"? This ${entityNoun} will be soft-deleted; existing data is kept but hidden.`
            : ""
        }
      />
    </>
  );
}
