"use client";

import { TrafficCone } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { CurrencyInputGroup } from "./currency-input-group";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHALLAN_STATUS_OPTIONS, TOLL_PAYMENT_STATUS_OPTIONS, TOLL_STATUS_PLACEHOLDER } from "@/lib/constants/entry-form";

const TOLL_FIELD_COUNT = 6;

type EntryFormGroupTollProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  isTollApplicable: boolean;
};

export function EntryFormGroupToll({ values, onFieldChange, isTollApplicable }: EntryFormGroupTollProps) {
  return (
    <EntryFormSectionCard icon={TrafficCone} title="Toll" fieldCount={TOLL_FIELD_COUNT}>
      <EntryFormField>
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
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="toll_status">Toll Status</Label>
        <Input
          id="toll_status"
          value={values.toll_status}
          placeholder={TOLL_STATUS_PLACEHOLDER}
          disabled={!isTollApplicable}
          onChange={(event) => onFieldChange("toll_status", event.target.value)}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="toll_amount">Toll Amount</Label>
        <CurrencyInputGroup
          id="toll_amount"
          value={values.toll_amount}
          disabled={!isTollApplicable}
          onChange={(value) => onFieldChange("toll_amount", value)}
        />
      </EntryFormField>

      <EntryFormField>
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
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="cash_toll">Cash Toll</Label>
        <CurrencyInputGroup
          id="cash_toll"
          value={values.cash_toll}
          disabled={!isTollApplicable}
          onChange={(value) => onFieldChange("cash_toll", value)}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="toll_short">Toll Short</Label>
        <CurrencyInputGroup
          id="toll_short"
          value={values.toll_short}
          disabled={!isTollApplicable}
          onChange={(value) => onFieldChange("toll_short", value)}
        />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
