"use client";

import { CreditCard } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { CurrencyInputGroup } from "./currency-input-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency } from "@/lib/format-currency";

type EntryFormGroupPaymentProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  paymentStatusOptions: string[];
  suggestedPaymentRecd: number;
  disabled?: boolean;
};

export function EntryFormGroupPayment({
  values,
  onFieldChange,
  paymentStatusOptions,
  suggestedPaymentRecd,
  disabled = false,
}: EntryFormGroupPaymentProps) {
  return (
    <EntryFormSectionCard icon={CreditCard} title="Payment">
      <EntryFormField>
        <Label htmlFor="payment_status">Trip Payment Status</Label>
        <Select
          value={values.payment_status}
          onValueChange={(value) => onFieldChange("payment_status", value)}
          disabled={disabled}
        >
          <SelectTrigger id="payment_status" aria-label="Trip Payment Status" disabled={disabled}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {paymentStatusOptions.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="payment_recd">Trip Amount Received</Label>
        <CurrencyInputGroup
          id="payment_recd"
          value={values.payment_recd}
          onChange={(value) => onFieldChange("payment_recd", value)}
          disabled={disabled}
        />
        <div className="font-mono text-[11px] text-muted-foreground">
          Suggested: {formatCurrency(suggestedPaymentRecd)} (Bill Amount − Short Amount)
        </div>
      </EntryFormField>

      <EntryFormField wide>
        <Label htmlFor="payment_details">Payment Details (Bank & Date)</Label>
        <Textarea
          id="payment_details"
          value={values.payment_details}
          disabled={disabled}
          onChange={(event) => onFieldChange("payment_details", event.target.value)}
        />
      </EntryFormField>

      <EntryFormField wide>
        <Label htmlFor="runsheet_payment_details">Runsheet/ Bill No/ AP210</Label>
        <Textarea
          id="runsheet_payment_details"
          value={values.runsheet_payment_details}
          disabled={disabled}
          onChange={(event) => onFieldChange("runsheet_payment_details", event.target.value)}
        />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
