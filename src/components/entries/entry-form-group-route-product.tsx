"use client";

import { useState } from "react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { AutocompleteField } from "./autocomplete-field";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OTHER_PARTY_OPTION_LABEL, VEHICLE_QNT_UNIT, VEHICLE_QNT_UNIT_STEP } from "@/lib/constants/entry-form";

type Suggestions = {
  loadedFrom: string[];
  loadedTo: string[];
  loadingRefinery: string[];
};

type EntryFormGroupRouteProductProps = {
  values: ShipmentFormInput;
  onFieldChange: (key: keyof ShipmentFormInput, value: unknown) => void;
  onUnitChange?: (unit: "KL" | "MT") => void;
  suggestions: Suggestions;
  products: string[];
  loadingPartyNames: string[];
  onCustomPartySaved: (name: string) => void;
};

export function EntryFormGroupRouteProduct({
  values,
  onFieldChange,
  onUnitChange,
  suggestions,
  products,
  loadingPartyNames,
  onCustomPartySaved,
}: EntryFormGroupRouteProductProps) {
  const [showOtherPartyInput, setShowOtherPartyInput] = useState(false);
  const [otherPartyName, setOtherPartyName] = useState("");

  return (
    <fieldset className="grid grid-cols-2 gap-4">
      <legend className="col-span-2 text-sm font-medium">Route & Product</legend>

      <AutocompleteField
        label="Loaded From"
        value={values.loaded_from}
        onChange={(value) => onFieldChange("loaded_from", value)}
        suggestions={suggestions.loadedFrom}
      />

      <AutocompleteField
        label="Loaded To"
        value={values.loaded_to}
        onChange={(value) => onFieldChange("loaded_to", value)}
        suggestions={suggestions.loadedTo}
      />

      <AutocompleteField
        label="Product"
        value={values.product}
        onChange={(value) => onFieldChange("product", value)}
        suggestions={products}
      />

      <AutocompleteField
        label="Loading Refinery"
        value={values.loading_refinery}
        onChange={(value) => onFieldChange("loading_refinery", value)}
        suggestions={suggestions.loadingRefinery}
      />

      <div className="col-span-2 flex flex-col gap-1.5">
        <Label htmlFor="loading_party_name">Loading Tender/Party Name</Label>
        <Select
          value={showOtherPartyInput ? OTHER_PARTY_OPTION_LABEL : values.loading_party_name}
          onValueChange={(value) => {
            if (value === OTHER_PARTY_OPTION_LABEL) {
              setShowOtherPartyInput(true);
              onFieldChange("loading_party_name", "");
            } else {
              setShowOtherPartyInput(false);
              onFieldChange("loading_party_name", value);
            }
          }}
        >
          <SelectTrigger id="loading_party_name" aria-label="Loading Tender/Party Name">
            <SelectValue placeholder="Select party" />
          </SelectTrigger>
          <SelectContent>
            {loadingPartyNames.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
            <SelectItem value={OTHER_PARTY_OPTION_LABEL}>{OTHER_PARTY_OPTION_LABEL}</SelectItem>
          </SelectContent>
        </Select>
        {showOtherPartyInput && (
          <div className="flex gap-2">
            <Input
              placeholder="New party name"
              value={otherPartyName}
              onChange={(event) => setOtherPartyName(event.target.value)}
            />
            <Button
              type="button"
              onClick={() => {
                const trimmed = otherPartyName.trim();
                if (!trimmed) return;
                onCustomPartySaved(trimmed);
                onFieldChange("loading_party_name", trimmed);
                setShowOtherPartyInput(false);
                setOtherPartyName("");
              }}
            >
              Save Party
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="vehicle_qnt">Vehicle Qty ({values.vehicle_qnt_unit})</Label>
        <div className="flex gap-2">
          <Input
            id="vehicle_qnt"
            type="number"
            step={VEHICLE_QNT_UNIT_STEP[values.vehicle_qnt_unit]}
            value={values.vehicle_qnt}
            onChange={(event) => onFieldChange("vehicle_qnt", Number(event.target.value))}
          />
          <Select
            value={values.vehicle_qnt_unit}
            onValueChange={(unit) => onUnitChange?.(unit as "KL" | "MT")}
          >
            <SelectTrigger aria-label="Unit">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={VEHICLE_QNT_UNIT.KL}>KL</SelectItem>
              <SelectItem value={VEHICLE_QNT_UNIT.MT}>MT</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rtkm">RTKM</Label>
        <Input
          id="rtkm"
          type="number"
          value={values.rtkm}
          onChange={(event) => onFieldChange("rtkm", Number(event.target.value))}
        />
      </div>
    </fieldset>
  );
}
