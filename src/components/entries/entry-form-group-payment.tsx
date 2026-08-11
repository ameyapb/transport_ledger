"use client";

import { CreditCard } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { CurrencyInputGroup } from "./currency-input-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const PAYMENT_FIELD_COUNT = 4;

type EntryFormGroupPaymentProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  paymentStatusOptions: string[];
};

export function EntryFormGroupPayment({ values, onFieldChange, paymentStatusOptions }: EntryFormGroupPaymentProps) {
  return (
    <EntryFormSectionCard icon={CreditCard} title="Payment" fieldCount={PAYMENT_FIELD_COUNT}>
      <EntryFormField>
        <Label htmlFor="payment_status">Trip Payment Status</Label>
        <Select value={values.payment_status} onValueChange={(value) => onFieldChange("payment_status", value)}>
          <SelectTrigger id="payment_status" aria-label="Trip Payment Status">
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
        <Label htmlFor="payment_recd">Payment Amount Received</Label>
        <CurrencyInputGroup
          id="payment_recd"
          value={values.payment_recd}
          onChange={(value) => onFieldChange("payment_recd", value)}
        />
      </EntryFormField>

      <EntryFormField wide>
        <Label htmlFor="payment_details">Payment Details</Label>
        <Textarea
          id="payment_details"
          value={values.payment_details}
          onChange={(event) => onFieldChange("payment_details", event.target.value)}
        />
      </EntryFormField>

      <EntryFormField wide>
        <Label htmlFor="runsheet_payment_details">Runsheet & Payment Details</Label>
        <Textarea
          id="runsheet_payment_details"
          value={values.runsheet_payment_details}
          onChange={(event) => onFieldChange("runsheet_payment_details", event.target.value)}
        />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
