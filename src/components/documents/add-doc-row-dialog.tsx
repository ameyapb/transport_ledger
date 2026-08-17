"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addDocRow } from "@/lib/actions/add-doc-row";
import {
  ADD_DOC_ROW_DIALOG_CANCEL_LABEL,
  ADD_DOC_ROW_DIALOG_SUBMIT_LABEL,
  ADD_DOC_ROW_DIALOG_TITLE,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const ADD_ROW_SUCCESS_MESSAGE = "Row added";

type AddDocRowDialogProps = {
  open: boolean;
  partitionId: string;
  columns: DocColumn[];
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(columns: DocColumn[]): Record<string, string> {
  return Object.fromEntries(columns.map((column) => [column.key, ""]));
}

export function AddDocRowDialog({ open, partitionId, columns, onOpenChange, onRowAdded }: AddDocRowDialogProps) {
  const [values, setValues] = useState<Record<string, string>>(() => buildEmptyValues(columns));
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setValues(buildEmptyValues(columns));
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addDocRow({ partitionId, values });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_ROW_SUCCESS_MESSAGE);
    onRowAdded(result.rowId);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{ADD_DOC_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="flex max-h-[22rem] flex-col gap-3 overflow-y-auto py-2">
          {columns.map((column) => (
            <div key={column.id} className="flex flex-col gap-1.5">
              <Label htmlFor={`add-doc-row-${column.id}`}>{column.label}</Label>
              <Input
                id={`add-doc-row-${column.id}`}
                aria-label={column.label}
                type={column.type === "number" ? "number" : column.type === "date" ? "date" : "text"}
                value={values[column.key] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [column.key]: event.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {ADD_DOC_ROW_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {ADD_DOC_ROW_DIALOG_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
