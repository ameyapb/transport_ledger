"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { addDocColumn } from "@/lib/actions/add-doc-column";
import { addDocRow } from "@/lib/actions/add-doc-row";
import { deleteDocColumn } from "@/lib/actions/delete-doc-column";
import {
  DOC_COLUMN_TYPES,
  DOC_MANAGE_COLUMNS_BUTTON_LABEL,
  DOC_MANAGE_COLUMNS_DIALOG_TITLE,
  type DocColumnTypeValue,
} from "@/lib/constants/documents";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import { ManageEntitiesDialog } from "./manage-entities-dialog";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const DOC_COLUMN_TYPE_LABELS: Record<DocColumnTypeValue, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
};

const ADD_ROW_SUCCESS_MESSAGE = "Row added";
const ADD_COLUMN_SUCCESS_MESSAGE = "Column added";
const DEFAULT_COLUMN_TYPE: DocColumnTypeValue = "text";

type DocumentsTableToolbarProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
};

export function DocumentsTableToolbar({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
}: DocumentsTableToolbarProps) {
  const router = useRouter();
  const [isAddColumnFormOpen, setIsAddColumnFormOpen] = useState(false);
  const [columnLabel, setColumnLabel] = useState("");
  const [columnType, setColumnType] = useState<DocColumnTypeValue>(DEFAULT_COLUMN_TYPE);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isManageColumnsDialogOpen, setIsManageColumnsDialogOpen] = useState(false);

  function resetAddColumnForm() {
    setIsAddColumnFormOpen(false);
    setColumnLabel("");
    setColumnType(DEFAULT_COLUMN_TYPE);
  }

  async function handleAddRow() {
    const result = await addDocRow({ partitionId });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success(ADD_ROW_SUCCESS_MESSAGE);
    router.refresh();
  }

  async function handleAddColumnSubmit() {
    setIsSubmitting(true);
    const result = await addDocColumn({ partitionId, label: columnLabel, type: columnType });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_COLUMN_SUCCESS_MESSAGE);
    router.refresh();
    resetAddColumnForm();
  }

  return (
    <>
      <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
        <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
          + Add Row
        </Button>

        <DocColumnVisibilityPopover
          partitionId={partitionId}
          columns={columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={onVisibleColumnKeysChange}
        />

        {isAdmin && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setIsManageColumnsDialogOpen(true)}>
            {DOC_MANAGE_COLUMNS_BUTTON_LABEL}
          </Button>
        )}

        {isAddColumnFormOpen ? (
          <div className="flex items-center gap-2">
            <Label htmlFor="new-doc-column-label" className="sr-only">
              Column label
            </Label>
            <Input
              id="new-doc-column-label"
              aria-label="Column label"
              placeholder="Column label"
              value={columnLabel}
              onChange={(event) => setColumnLabel(event.target.value)}
              className="h-8 w-48"
              autoFocus
            />
            <Select value={columnType} onValueChange={(value) => setColumnType(value as DocColumnTypeValue)}>
              <SelectTrigger aria-label="Column type" className="h-8 w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DOC_COLUMN_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {DOC_COLUMN_TYPE_LABELS[type]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" onClick={handleAddColumnSubmit} disabled={isSubmitting}>
              Add
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={resetAddColumnForm}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" size="sm" onClick={() => setIsAddColumnFormOpen(true)}>
            + Add Column
          </Button>
        )}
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
