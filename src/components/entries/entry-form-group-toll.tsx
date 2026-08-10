"use client";

import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHALLAN_STATUS_OPTIONS, TOLL_PAYMENT_STATUS_OPTIONS, TOLL_STATUS_PLACEHOLDER } from "@/lib/constants/entry-form";

type EntryFormGroupTollProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  isTollApplicable: boolean;
};

export function EntryFormGroupToll({ values, onFieldChange, isTollApplicable }: EntryFormGroupTollProps) {
  return (
    <fieldset className="grid grid-cols-2 gap-4">
      <legend className="col-span-2 text-sm font-medium">Toll</legend>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="challan_status">Challan Status</Label>
        <Select
          value={values.challan_status}
          onValueChange={(value) => onFieldChange("challan_status", value)}
          disabled={!isTollApplicable}
        >
          <SelectTrigger id="challan_status" aria-label="Challan Status" disabled={!isTollApplicable}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {CHALLAN_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="toll_status">Toll Status</Label>
        <Input
          id="toll_status"
          value={values.toll_status}
          placeholder={TOLL_STATUS_PLACEHOLDER}
          disabled={!isTollApplicable}
          onChange={(event) => onFieldChange("toll_status", event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="toll_amount">Toll Amount</Label>
        <Input
          id="toll_amount"
          type="number"
          value={values.toll_amount}
          disabled={!isTollApplicable}
          onChange={(event) => onFieldChange("toll_amount", Number(event.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="toll_payment_status">Toll Payment Status</Label>
        <Select
          value={values.toll_payment_status}
          onValueChange={(value) => onFieldChange("toll_payment_status", value)}
          disabled={!isTollApplicable}
        >
          <SelectTrigger id="toll_payment_status" aria-label="Toll Payment Status" disabled={!isTollApplicable}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {TOLL_PAYMENT_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="cash_toll">Cash Toll</Label>
        <Input
          id="cash_toll"
          type="number"
          value={values.cash_toll}
          disabled={!isTollApplicable}
          onChange={(event) => onFieldChange("cash_toll", Number(event.target.value))}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="toll_short">Toll Short</Label>
        <Input
          id="toll_short"
          type="number"
          value={values.toll_short}
          disabled={!isTollApplicable}
          onChange={(event) => onFieldChange("toll_short", Number(event.target.value))}
        />
      </div>
    </fieldset>
  );
}
