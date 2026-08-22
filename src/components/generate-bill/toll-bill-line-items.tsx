"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { TollBillLineItemInput } from "@/lib/toll-bill-shared";

export type TollBillLineItemState = TollBillLineItemInput;

const TOLL_BILL_ADD_LINE_LABEL = "+ Add Line";
const TOLL_BILL_LINE_ITEM_SR_NO_LABEL = "Sr.No";
const TOLL_BILL_LINE_ITEM_CHALLAN_NO_LABEL = "Challan No";
const TOLL_BILL_LINE_ITEM_TANKER_NO_LABEL = "Tanker No";
const TOLL_BILL_LINE_ITEM_DATE_LABEL = "Date";
const TOLL_BILL_LINE_ITEM_FROM_LABEL = "From";
const TOLL_BILL_LINE_ITEM_DESTINATION_LABEL = "Destination";
const TOLL_BILL_LINE_ITEM_LR_NO_LABEL = "LR No";
const TOLL_BILL_LINE_ITEM_QUANTITY_LABEL = "Quantity";
const TOLL_BILL_LINE_ITEM_TOLL_AMOUNT_LABEL = "Toll Amount";

let lineItemIdCounter = 0;
function nextLineItemId(): string {
  lineItemIdCounter += 1;
  return `line-item-${lineItemIdCounter}-${Date.now()}`;
}

function buildBlankLineItem(): TollBillLineItemState {
  return {
    id: nextLineItemId(),
    challanNo: "",
    tankerNo: "",
    date: "",
    from: "",
    destination: "",
    lrNo: "",
    quantity: "",
    tollAmount: "",
  };
}

type TollBillLineItemsProps = {
  lineItems: TollBillLineItemState[];
  onChange: (lineItems: TollBillLineItemState[]) => void;
};

export function TollBillLineItems({ lineItems, onChange }: TollBillLineItemsProps) {
  function handleAddLine() {
    onChange([...lineItems, buildBlankLineItem()]);
  }

  function handleRemove(id: string) {
    onChange(lineItems.filter((item) => item.id !== id));
  }

  function handleFieldChange(id: string, field: keyof TollBillLineItemState, value: string) {
    onChange(lineItems.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  }

  return (
    <div className="flex flex-col gap-2">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{TOLL_BILL_LINE_ITEM_SR_NO_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_CHALLAN_NO_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_TANKER_NO_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_DATE_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_FROM_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_DESTINATION_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_LR_NO_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_QUANTITY_LABEL}</TableHead>
            <TableHead>{TOLL_BILL_LINE_ITEM_TOLL_AMOUNT_LABEL}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {lineItems.map((item, index) => (
            <TableRow key={item.id}>
              <TableCell>{index + 1}</TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_CHALLAN_NO_LABEL}
                  value={item.challanNo}
                  onChange={(event) => handleFieldChange(item.id, "challanNo", event.target.value.toUpperCase())}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_TANKER_NO_LABEL}
                  value={item.tankerNo}
                  onChange={(event) => handleFieldChange(item.id, "tankerNo", event.target.value.toUpperCase())}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_DATE_LABEL}
                  type="date"
                  value={item.date}
                  onChange={(event) => handleFieldChange(item.id, "date", event.target.value)}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_FROM_LABEL}
                  value={item.from}
                  onChange={(event) => handleFieldChange(item.id, "from", event.target.value.toUpperCase())}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_DESTINATION_LABEL}
                  value={item.destination}
                  onChange={(event) => handleFieldChange(item.id, "destination", event.target.value.toUpperCase())}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_LR_NO_LABEL}
                  value={item.lrNo}
                  onChange={(event) => handleFieldChange(item.id, "lrNo", event.target.value.toUpperCase())}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_QUANTITY_LABEL}
                  type="number"
                  value={item.quantity}
                  onChange={(event) => handleFieldChange(item.id, "quantity", event.target.value)}
                />
              </TableCell>
              <TableCell>
                <Input
                  aria-label={TOLL_BILL_LINE_ITEM_TOLL_AMOUNT_LABEL}
                  type="number"
                  value={item.tollAmount}
                  onChange={(event) => handleFieldChange(item.id, "tollAmount", event.target.value)}
                />
              </TableCell>
              <TableCell>
                <button
                  type="button"
                  aria-label={`Remove line ${index + 1}`}
                  onClick={() => handleRemove(item.id)}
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
        {TOLL_BILL_ADD_LINE_LABEL}
      </Button>
    </div>
  );
}
