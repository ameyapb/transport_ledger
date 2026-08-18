"use client";

import { useState } from "react";
import { AddDocRowDialog } from "./add-doc-row-dialog";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";
import { DOC_MANAGE_COLUMNS_DIALOG_TITLE } from "@/lib/constants/documents";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import { Button } from "@/components/ui/button";
import type { DocColumn } from "@/lib/supabase/queries/documents";

type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
  ageColumn: string | null;
  warnDays: number;
  onRowAdded: (rowId: string) => void;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
  ageColumn,
  warnDays,
  onRowAdded,
}: DocumentsTableToolbarProps) {
  const [isManageColumnsDialogOpen, setIsManageColumnsDialogOpen] = useState(false);
  const [isAddRowDialogOpen, setIsAddRowDialogOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={() => setIsAddRowDialogOpen(true)}>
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
      <AddDocRowDialog
        open={isAddRowDialogOpen}
        partitionId={partitionId}
        columns={columns}
        ageColumn={ageColumn}
        warnDays={warnDays}
        onOpenChange={setIsAddRowDialogOpen}
        onRowAdded={onRowAdded}
      />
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
