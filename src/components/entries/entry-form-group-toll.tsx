"use client";

import { TrafficCone } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { CurrencyInputGroup } from "./currency-input-group";
import { ComputedValueCard } from "./computed-value-card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CHALLAN_STATUS_OPTIONS, TOLL_PAYMENT_STATUS_OPTIONS, TOLL_STATUS_OPTIONS } from "@/lib/constants/entry-form";
import { formatCurrency } from "@/lib/format-currency";

type EntryFormGroupTollProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  isTollApplicable: boolean;
  tollShortPreview: number;
  disabled?: boolean;
};

export function EntryFormGroupToll({
  values,
  onFieldChange,
  isTollApplicable,
  tollShortPreview,
  disabled = false,
}: EntryFormGroupTollProps) {
  return (
    <EntryFormSectionCard icon={TrafficCone} title="Toll">
      <EntryFormField>
        <Label htmlFor="challan_status">Challan Status</Label>
        <Select
          value={values.challan_status}
          onValueChange={(value) => onFieldChange("challan_status", value)}
          disabled={disabled || !isTollApplicable}
        >
          <SelectTrigger id="challan_status" aria-label="Challan Status" disabled={disabled || !isTollApplicable}>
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
        <Select
          value={values.toll_status}
          onValueChange={(value) => onFieldChange("toll_status", value)}
          disabled={disabled}
        >
          <SelectTrigger id="toll_status" aria-label="Toll Status" disabled={disabled}>
            <SelectValue placeholder="Select status" />
          </SelectTrigger>
          <SelectContent>
            {TOLL_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="toll_amount">Fastag Toll Amount</Label>
        <CurrencyInputGroup
          id="toll_amount"
          value={values.toll_amount}
          disabled={disabled || !isTollApplicable}
          onChange={(value) => onFieldChange("toll_amount", value)}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="toll_payment_status">Toll Payment Status</Label>
        <Select
          value={values.toll_payment_status}
          onValueChange={(value) => onFieldChange("toll_payment_status", value)}
          disabled={disabled || !isTollApplicable}
        >
          <SelectTrigger
            id="toll_payment_status"
            aria-label="Toll Payment Status"
            disabled={disabled || !isTollApplicable}
          >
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
        <Label htmlFor="cash_toll">Cash Toll Applicable</Label>
        <CurrencyInputGroup
          id="cash_toll"
          value={values.cash_toll}
          disabled={disabled || !isTollApplicable}
          onChange={(value) => onFieldChange("cash_toll", value)}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="cash_toll_received">Cash Toll Received</Label>
        <CurrencyInputGroup
          id="cash_toll_received"
          value={values.cash_toll_received}
          disabled={disabled || !isTollApplicable}
          onChange={(value) => onFieldChange("cash_toll_received", value)}
        />
      </EntryFormField>

      <EntryFormField>
        <ComputedValueCard
          icon={TrafficCone}
          label="Toll Short (auto)"
          value={formatCurrency(tollShortPreview)}
        />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
