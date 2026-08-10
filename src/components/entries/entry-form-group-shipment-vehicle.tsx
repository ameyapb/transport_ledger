"use client";

import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { AutocompleteField } from "./autocomplete-field";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { COMPANY_NAME_OPTIONS } from "@/lib/constants/entry-form";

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
};

export function EntryFormGroupShipmentVehicle({
  values,
  onFieldChange,
  suggestions,
  isDuplicateShipmentNo,
  isNewVehicle,
  isNewDriver,
}: EntryFormGroupShipmentVehicleProps) {
  return (
    <fieldset className="grid grid-cols-2 gap-4">
      <legend className="col-span-2 text-sm font-medium">Shipment & Vehicle</legend>

      <AutocompleteField
        label="Entry By"
        value={values.entered_by}
        onChange={(value) => onFieldChange("entered_by", value)}
        suggestions={suggestions.enteredBy}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="company_name">Company Name</Label>
        <Select value={values.company_name} onValueChange={(value) => onFieldChange("company_name", value)}>
          <SelectTrigger id="company_name" aria-label="Company Name">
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
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="date_of_loading">Date of Loading</Label>
        <Input
          id="date_of_loading"
          type="date"
          value={values.date_of_loading}
          onChange={(event) => onFieldChange("date_of_loading", event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <AutocompleteField
          label="Vehicle No."
          value={values.vehicle_no}
          onChange={(value) => onFieldChange("vehicle_no", value)}
          suggestions={suggestions.vehicleNo}
          uppercase
        />
        {isNewVehicle && values.vehicle_no.trim().length > 0 && (
          <p className="text-xs text-muted-foreground">New vehicle — confirmed on save.</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="shipment_no">Shipment No.</Label>
        <Input
          id="shipment_no"
          value={values.shipment_no}
          aria-invalid={isDuplicateShipmentNo}
          onChange={(event) => onFieldChange("shipment_no", event.target.value)}
        />
        {isDuplicateShipmentNo && (
          <p className="text-xs text-destructive">This Shipment No. is already in use.</p>
        )}
      </div>

      <AutocompleteField
        label="LR No."
        value={values.lr_no}
        onChange={(value) => onFieldChange("lr_no", value)}
        suggestions={suggestions.lrNo}
        placeholder="Party loads only…"
      />

      <div className="flex flex-col gap-1.5">
        <AutocompleteField
          label="Driver Name"
          value={values.driver_name}
          onChange={(value) => onFieldChange("driver_name", value)}
          suggestions={suggestions.driverName}
          uppercase
        />
        {isNewDriver && values.driver_name.trim().length > 0 && (
          <p className="text-xs text-muted-foreground">New driver — confirmed on save.</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="license_no">License No.</Label>
        <Input
          id="license_no"
          value={values.license_no}
          onChange={(event) => onFieldChange("license_no", event.target.value)}
        />
        {values.license_pending && <Badge variant="pending">· pending</Badge>}
      </div>
    </fieldset>
  );
}
