"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addStatementOfBillRow } from "@/lib/actions/add-statement-of-bill-row";
import { STATEMENT_OF_BILLS_COLUMNS, type StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";
import {
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_CANCEL_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_SUBMIT_LABEL,
  ADD_STATEMENT_OF_BILL_ROW_DIALOG_TITLE,
  ADD_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE,
} from "@/lib/constants/statement-of-bills";

type StatementOfBillsAddRowDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRowAdded: (rowId: string) => void;
};

function buildEmptyValues(): Record<StatementOfBillColumnKey, string> {
  return Object.fromEntries(STATEMENT_OF_BILLS_COLUMNS.map((column) => [column.key, ""])) as Record<
    StatementOfBillColumnKey,
    string
  >;
}

function inputTypeForColumnKind(kind: (typeof STATEMENT_OF_BILLS_COLUMNS)[number]["kind"]): string {
  if (kind === "number" || kind === "money") return "number";
  if (kind === "date") return "date";
  return "text";
}

export function StatementOfBillsAddRowDialog({ open, onOpenChange, onRowAdded }: StatementOfBillsAddRowDialogProps) {
  const [values, setValues] = useState<Record<StatementOfBillColumnKey, string>>(buildEmptyValues);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) setValues(buildEmptyValues());
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    const result = await addStatementOfBillRow(values);
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_STATEMENT_OF_BILL_ROW_SUCCESS_MESSAGE);
    onRowAdded(result.rowId);
    handleOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{ADD_STATEMENT_OF_BILL_ROW_DIALOG_TITLE}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 py-2">
          {STATEMENT_OF_BILLS_COLUMNS.map((column) => (
            <div key={column.key} className="flex flex-col gap-1.5">
              <Label htmlFor={`add-statement-of-bill-row-${column.key}`}>{column.label}</Label>
              <Input
                id={`add-statement-of-bill-row-${column.key}`}
                aria-label={column.label}
                type={inputTypeForColumnKind(column.kind)}
                value={values[column.key]}
                onChange={(event) => setValues((current) => ({ ...current, [column.key]: event.target.value }))}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {ADD_STATEMENT_OF_BILL_ROW_DIALOG_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {ADD_STATEMENT_OF_BILL_ROW_DIALOG_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
