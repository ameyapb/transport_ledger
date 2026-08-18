"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { addDocRow } from "@/lib/actions/add-doc-row";
import { bucketExpiryStatus, type DocumentDateStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { DOCUMENT_STATUS_BADGE_VARIANT, DOCUMENT_STATUS_LABEL } from "@/lib/constants/documents-ui";
import {
  ADD_DOC_ROW_DIALOG_CANCEL_LABEL,
  ADD_DOC_ROW_DIALOG_SUBMIT_LABEL,
  ADD_DOC_ROW_DIALOG_TITLE,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const ADD_ROW_SUCCESS_MESSAGE = "Row added";
const ADD_ROW_PREVIEW_HEADING = "Preview";
const ADD_ROW_PREVIEW_EMPTY_VALUE_PLACEHOLDER = "—";

type AddDocRowDialogProps = {
  open: boolean;
  partitionId: string;
  columns: DocColumn[];
  ageColumn: string | null;
  warnDays: number;
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(columns: DocColumn[]): Record<string, string> {
  return Object.fromEntries(columns.map((column) => [column.key, ""]));
}

function computePreviewStatus(
  column: DocColumn,
  value: string,
  ageColumn: string | null,
  warnDays: number,
): DocumentDateStatus {
  if (column.type !== "date") return "none";
  if (column.key === ageColumn) return bucketVehicleAgeStatus(value, false);
  return bucketExpiryStatus(value, warnDays);
}

export function AddDocRowDialog({
  open,
  partitionId,
  columns,
  ageColumn,
  warnDays,
  onOpenChange,
  onRowAdded,
}: AddDocRowDialogProps) {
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
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{ADD_DOC_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 md:flex-row">
          <div className="grid max-h-[22rem] flex-1 grid-cols-2 gap-x-4 gap-y-3 overflow-y-auto py-2">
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
          <div
            data-testid="add-doc-row-preview"
            className="flex-1 rounded-lg border border-border bg-muted/30 p-3"
          >
            <div className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
              {ADD_ROW_PREVIEW_HEADING}
            </div>
            <div className="flex flex-col gap-2">
              {columns.map((column) => {
                const value = values[column.key] ?? "";
                const status = computePreviewStatus(column, value, ageColumn, warnDays);
                const badgeVariant = DOCUMENT_STATUS_BADGE_VARIANT[status];
                return (
                  <div key={column.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="text-muted-foreground">{column.label}</span>
                    <span className="flex items-center gap-2">
                      <span>{value.trim().length > 0 ? value : ADD_ROW_PREVIEW_EMPTY_VALUE_PLACEHOLDER}</span>
                      {badgeVariant && <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[status]}</Badge>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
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
