"use client";

import { Truck } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { AutocompleteField } from "./autocomplete-field";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { CHALLAN_STATUS_OPTIONS, COMPANY_NAME_OPTIONS } from "@/lib/constants/entry-form";

type Suggestions = {
  enteredBy: string[];
  vehicleNo: string[];
  lrNo: string[];
  driverName: string[];
};

type EntryFormGroupShipmentVehicleProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  suggestions: Suggestions;
  isNewVehicle: boolean;
  isNewDriver: boolean;
  isDuplicateShipmentNo: boolean;
  isDuplicateLrNo: boolean;
  disabled?: boolean;
};

export function EntryFormGroupShipmentVehicle({
  values,
  onFieldChange,
  suggestions,
  isDuplicateShipmentNo,
  isDuplicateLrNo,
  isNewVehicle,
  isNewDriver,
  disabled = false,
}: EntryFormGroupShipmentVehicleProps) {
  return (
    <EntryFormSectionCard icon={Truck} title="Shipment & Vehicle">
      <EntryFormField>
        <AutocompleteField
          label="Entry By"
          value={values.entered_by}
          onChange={(value) => onFieldChange("entered_by", value)}
          suggestions={suggestions.enteredBy}
          disabled={disabled}
        />
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="company_name">Company Name</Label>
        <Select
          value={values.company_name}
          onValueChange={(value) => onFieldChange("company_name", value)}
          disabled={disabled}
        >
          <SelectTrigger id="company_name" aria-label="Company Name" disabled={disabled}>
            <SelectValue placeholder="Select company" />
          </SelectTrigger>
          <SelectContent>
            {COMPANY_NAME_OPTIONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="date_of_loading">Date of Loading</Label>
        <Input
          id="date_of_loading"
          type="date"
          value={values.date_of_loading}
          disabled={disabled}
          onChange={(event) => onFieldChange("date_of_loading", event.target.value)}
        />
      </EntryFormField>

      <EntryFormField full className="relative rounded-md border border-dashed border-primary/30 bg-primary/[0.03] p-3 pb-2.5">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-3.5 gap-y-3.5">
          <EntryFormField>
            <AutocompleteField
              label="Vehicle No."
              value={values.vehicle_no}
              onChange={(value) => onFieldChange("vehicle_no", value)}
              suggestions={suggestions.vehicleNo}
              uppercase
              disabled={disabled}
            />
            {isNewVehicle && values.vehicle_no.trim().length > 0 && (
              <p className="text-xs text-muted-foreground">New vehicle — confirmed on save.</p>
            )}
          </EntryFormField>

          <EntryFormField>
            <Label htmlFor="shipment_no">Shipment No.</Label>
            <Input
              id="shipment_no"
              value={values.shipment_no}
              aria-invalid={isDuplicateShipmentNo}
              disabled={disabled}
              onChange={(event) => onFieldChange("shipment_no", event.target.value)}
            />
            {isDuplicateShipmentNo && (
              <p className="text-xs text-destructive">This Shipment No. is already in use.</p>
            )}
          </EntryFormField>

          <EntryFormField>
            <AutocompleteField
              label="LR No."
              value={values.lr_no}
              onChange={(value) => onFieldChange("lr_no", value)}
              suggestions={suggestions.lrNo}
              placeholder="Party loads only…"
              invalid={isDuplicateLrNo}
              disabled={disabled}
            />
            {isDuplicateLrNo && <p className="text-xs text-destructive">This LR No. is already in use.</p>}
          </EntryFormField>
        </div>
        <p className="mt-2 text-[11px] font-medium tracking-wide text-primary/70 uppercase">
          Fill in at least one to identify this trip
        </p>
      </EntryFormField>

      <EntryFormField>
        <AutocompleteField
          label="Driver Name"
          value={values.driver_name}
          onChange={(value) => onFieldChange("driver_name", value)}
          suggestions={suggestions.driverName}
          uppercase
          disabled={disabled}
        />
        {isNewDriver && values.driver_name.trim().length > 0 && (
          <p className="text-xs text-muted-foreground">New driver — confirmed on save.</p>
        )}
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="license_no">License No.</Label>
        <Input
          id="license_no"
          value={values.license_no}
          disabled={disabled}
          onChange={(event) => onFieldChange("license_no", event.target.value)}
        />
        {values.license_pending && <Badge variant="pending">· pending</Badge>}
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="challan_status">Challan Status</Label>
        <Select
          value={values.challan_status}
          onValueChange={(value) => onFieldChange("challan_status", value)}
          disabled={disabled}
        >
          <SelectTrigger id="challan_status" aria-label="Challan Status" disabled={disabled}>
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
    </EntryFormSectionCard>
  );
}
