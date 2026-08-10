"use client";

import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type EntryFormGroupPaymentProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  paymentStatusOptions: string[];
};

export function EntryFormGroupPayment({ values, onFieldChange, paymentStatusOptions }: EntryFormGroupPaymentProps) {
  return (
    <fieldset className="grid grid-cols-2 gap-4">
      <legend className="col-span-2 text-sm font-medium">Payment</legend>

      <div className="flex flex-col gap-1.5">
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
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="payment_recd">Payment Amount Received</Label>
        <Input
          id="payment_recd"
          type="number"
          value={values.payment_recd}
          onChange={(event) => onFieldChange("payment_recd", Number(event.target.value))}
        />
      </div>

      <div className="col-span-2 flex flex-col gap-1.5">
        <Label htmlFor="payment_details">Payment Details</Label>
        <Textarea
          id="payment_details"
          value={values.payment_details}
          onChange={(event) => onFieldChange("payment_details", event.target.value)}
        />
      </div>

      <div className="col-span-2 flex flex-col gap-1.5">
        <Label htmlFor="runsheet_payment_details">Runsheet & Payment Details</Label>
        <Textarea
          id="runsheet_payment_details"
          value={values.runsheet_payment_details}
          onChange={(event) => onFieldChange("runsheet_payment_details", event.target.value)}
        />
      </div>
    </fieldset>
  );
}
