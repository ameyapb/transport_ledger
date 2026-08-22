"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type RunsheetBillLineItemState = {
  key: string;
  description: string;
  amount: string;
  autoDescription: string;
};

const RUNSHEET_BILL_ADD_LINE_LABEL = "+ Add Line";
const RUNSHEET_BILL_LINE_ITEM_SR_NO_LABEL = "Sr.No";
const RUNSHEET_BILL_LINE_ITEM_DESCRIPTION_LABEL = "Description";
const RUNSHEET_BILL_LINE_ITEM_AMOUNT_LABEL = "Amount";

let lineItemKeyCounter = 0;
function nextLineItemKey(): string {
  lineItemKeyCounter += 1;
  return `line-item-${lineItemKeyCounter}-${Date.now()}`;
}

type RunsheetBillLineItemsProps = {
  lineItems: RunsheetBillLineItemState[];
  onChange: (lineItems: RunsheetBillLineItemState[]) => void;
  buildAutoDescription: () => string;
};

export function RunsheetBillLineItems({ lineItems, onChange, buildAutoDescription }: RunsheetBillLineItemsProps) {
  function handleAddLine() {
    const autoDescription = buildAutoDescription();
    onChange([...lineItems, { key: nextLineItemKey(), description: autoDescription, amount: "", autoDescription }]);
  }

  function handleRemove(key: string) {
    onChange(lineItems.filter((item) => item.key !== key));
  }

  function handleDescriptionChange(key: string, value: string) {
    onChange(lineItems.map((item) => (item.key === key ? { ...item, description: value.toUpperCase() } : item)));
  }

  function handleAmountChange(key: string, value: string) {
    onChange(lineItems.map((item) => (item.key === key ? { ...item, amount: value } : item)));
  }

  return (
    <div className="flex flex-col gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{RUNSHEET_BILL_LINE_ITEM_SR_NO_LABEL}</TableHead>
            <TableHead>{RUNSHEET_BILL_LINE_ITEM_DESCRIPTION_LABEL}</TableHead>
            <TableHead>{RUNSHEET_BILL_LINE_ITEM_AMOUNT_LABEL}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {lineItems.map((item, index) => (
            <TableRow key={item.key}>
              <TableCell>{index + 1}</TableCell>
              <TableCell>
                <Input
                  aria-label={RUNSHEET_BILL_LINE_ITEM_DESCRIPTION_LABEL}
                  value={item.description}
                  onChange={(event) => handleDescriptionChange(item.key, event.target.value)}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={RUNSHEET_BILL_LINE_ITEM_AMOUNT_LABEL}
                  type="number"
                  value={item.amount}
                  onChange={(event) => handleAmountChange(item.key, event.target.value)}
                />
              </TableCell>
              <TableCell>
                <button
                  type="button"
                  aria-label={`Remove line ${index + 1}`}
                  onClick={() => handleRemove(item.key)}
                  className="flex size-6 items-center justify-center text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button type="button" variant="outline" onClick={handleAddLine} className="self-start">
        {RUNSHEET_BILL_ADD_LINE_LABEL}
      </Button>
    </div>
  );
}
