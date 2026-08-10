"use client";

import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

type EntryFormGroupBillingProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  billAmountPreview: number;
  shortAmountPreview: number;
};

export function EntryFormGroupBilling({
  values,
  onFieldChange,
  billAmountPreview,
  shortAmountPreview,
}: EntryFormGroupBillingProps) {
  return (
    <fieldset className="grid grid-cols-2 gap-4">
      <legend className="col-span-2 text-sm font-medium">Billing</legend>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rate">Trip Rate (per {values.vehicle_qnt_unit})</Label>
        <Input
          id="rate"
          type="number"
          value={values.rate}
          onChange={(event) => onFieldChange("rate", Number(event.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Bill Amount (auto)</Label>
        <p className="font-mono tabular-nums text-primary">{billAmountPreview}</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="short_qty">Short Quantity</Label>
        <Input
          id="short_qty"
          type="number"
          value={values.short_qty}
          onChange={(event) => onFieldChange("short_qty", Number(event.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="shortage_rate">Shortage Rate</Label>
        <Input
          id="shortage_rate"
          type="number"
          value={values.shortage_rate}
          onChange={(event) => onFieldChange("shortage_rate", Number(event.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Short Amount (auto)</Label>
        <p className="font-mono tabular-nums text-primary">{shortAmountPreview}</p>
      </div>
    </fieldset>
  );
}
