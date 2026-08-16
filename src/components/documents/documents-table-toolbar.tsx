"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addDocRow } from "@/lib/actions/add-doc-row";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";
import { DOC_MANAGE_COLUMNS_DIALOG_TITLE } from "@/lib/constants/documents";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const ADD_ROW_SUCCESS_MESSAGE = "Row added";

type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
  onRowAdded: (rowId: string) => void;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
  onRowAdded,
}: DocumentsTableToolbarProps) {
  const router = useRouter();
  const [isManageColumnsDialogOpen, setIsManageColumnsDialogOpen] = useState(false);

  async function handleAddRow() {
    const result = await addDocRow({ partitionId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    onRowAdded(result.rowId);
    toast.success(ADD_ROW_SUCCESS_MESSAGE);
    router.refresh();
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
          + Add Row
        </Button>

        <div className="ml-auto flex items-center gap-2">
          <DocColumnVisibilityPopover
            partitionId={partitionId}
            columns={columns}
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={onVisibleColumnKeysChange}
            isAdmin={isAdmin}
            onManageColumnsClick={() => setIsManageColumnsDialogOpen(true)}
          />
        </div>
      </div>
      {isAdmin && (
        <ManageEntitiesDialog
          open={isManageColumnsDialogOpen}
          onOpenChange={setIsManageColumnsDialogOpen}
          title={DOC_MANAGE_COLUMNS_DIALOG_TITLE}
          entities={columns.map((column) => ({ id: column.id, label: column.label, meta: column.type }))}
          entityNoun="column"
          onDelete={(columnId) => deleteDocColumn({ columnId })}
        />
      )}
    </>
  );
}
