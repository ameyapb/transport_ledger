"use client";

import { Banknote } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { CurrencyInputGroup } from "./currency-input-group";
import { ComputedValueCard } from "./computed-value-card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/format-currency";

type EntryFormGroupBillingProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  billAmountPreview: number;
  shortAmountPreview: number;
  disabled?: boolean;
};

function getBillAmountFormula(values: ShipmentFormInput): string {
  const quantity = values.vehicle_qnt ?? 0;
  const rate = values.rate ?? 0;
  const rtkm = values.rtkm ?? 0;
  const quantityLabel = values.vehicle_qnt_unit ? `${quantity} ${values.vehicle_qnt_unit}` : `${quantity}`;
  if (rtkm > 0) {
    return `${quantityLabel} × ₹${rate} × ${rtkm} km`;
  }
  return `${quantityLabel} × ₹${rate}`;
}

export function EntryFormGroupBilling({
  values,
  onFieldChange,
  billAmountPreview,
  shortAmountPreview,
  disabled = false,
}: EntryFormGroupBillingProps) {
  return (
    <EntryFormSectionCard icon={Banknote} title="Billing">
      <EntryFormField>
        <Label htmlFor="rate">Tender Rate{values.vehicle_qnt_unit ? ` (per ${values.vehicle_qnt_unit})` : ""}</Label>
        <CurrencyInputGroup
          id="rate"
          value={values.rate}
          onChange={(value) => onFieldChange("rate", value)}
          disabled={disabled}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="short_qty">Short Quantity</Label>
        <Input
          id="short_qty"
          type="number"
          value={values.short_qty ?? ""}
          placeholder="0"
          disabled={disabled}
          onChange={(event) =>
            onFieldChange("short_qty", event.target.value === "" ? null : Number(event.target.value))
          }
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="shortage_rate">Shortage Product Rate/ per litre or unit</Label>
        <CurrencyInputGroup
          id="shortage_rate"
          value={values.shortage_rate}
          onChange={(value) => onFieldChange("shortage_rate", value)}
          disabled={disabled}
        />
      </EntryFormField>

      <EntryFormField wide className="flex-row items-center gap-3.5">
        <div className="min-w-0 flex-1 font-mono text-[11px] text-muted-foreground">
          {getBillAmountFormula(values)}
        </div>
      </EntryFormField>

      <EntryFormField wide>
        <ComputedValueCard icon={Banknote} label="Bill Amount (auto)" value={formatCurrency(billAmountPreview)} />
      </EntryFormField>

      <EntryFormField wide>
        <ComputedValueCard icon={Banknote} label="Short Amount (auto)" value={formatCurrency(shortAmountPreview)} />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
