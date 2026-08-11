"use client";

import { ArrowRight, Route } from "lucide-react";
import type { ShipmentFormInput } from "@/lib/actions/save-shipment";
import { AutocompleteField } from "./autocomplete-field";
import { LockedListField } from "./locked-list-field";
import { EntryFormField, EntryFormSectionCard } from "./entry-form-section-card";
import { UnitInputGroup } from "./currency-input-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VEHICLE_QNT_UNIT, VEHICLE_QNT_UNIT_STEP } from "@/lib/constants/entry-form";

const ROUTE_PRODUCT_FIELD_COUNT = 7;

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
  onCustomProductSaved: (product: string) => void;
  onCustomPartySaved: (name: string) => void;
};

export function EntryFormGroupRouteProduct({
  values,
  onFieldChange,
  onUnitChange,
  suggestions,
  products,
  loadingPartyNames,
  onCustomProductSaved,
  onCustomPartySaved,
}: EntryFormGroupRouteProductProps) {
  return (
    <EntryFormSectionCard icon={Route} title="Route & Product" fieldCount={ROUTE_PRODUCT_FIELD_COUNT}>
      <EntryFormField full className="flex-row items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <AutocompleteField
            label="Loaded From"
            value={values.loaded_from}
            onChange={(value) => onFieldChange("loaded_from", value)}
            suggestions={suggestions.loadedFrom}
          />
        </div>
        <div className="mb-2 flex shrink-0 items-center gap-1.5 text-primary">
          <span className="size-1.5 shrink-0 rounded-full bg-current" />
          <span className="h-px w-10 shrink-0 bg-[repeating-linear-gradient(90deg,currentColor_0_4px,transparent_4px_8px)]" />
          <ArrowRight className="size-3.5 shrink-0" />
          <span className="h-px w-10 shrink-0 bg-[repeating-linear-gradient(90deg,currentColor_0_4px,transparent_4px_8px)]" />
          <span className="size-1.5 shrink-0 rounded-full bg-current" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <AutocompleteField
            label="Loaded To"
            value={values.loaded_to}
            onChange={(value) => onFieldChange("loaded_to", value)}
            suggestions={suggestions.loadedTo}
          />
        </div>
      </EntryFormField>

      <EntryFormField>
        <LockedListField
          id="product"
          label="Product"
          value={values.product}
          options={products}
          placeholder="Select product"
          onValueSelected={(value) => onFieldChange("product", value)}
          onCustomValueSaved={onCustomProductSaved}
        />
      </EntryFormField>

      <EntryFormField>
        <AutocompleteField
          label="Loading Refinery"
          value={values.loading_refinery}
          onChange={(value) => onFieldChange("loading_refinery", value)}
          suggestions={suggestions.loadingRefinery}
        />
      </EntryFormField>

      <EntryFormField wide>
        <LockedListField
          id="loading_party_name"
          label="Loading Tender/Party Name"
          value={values.loading_party_name}
          options={loadingPartyNames}
          placeholder="Select party"
          onValueSelected={(value) => onFieldChange("loading_party_name", value)}
          onCustomValueSaved={onCustomPartySaved}
        />
      </EntryFormField>

      <EntryFormField wide>
        <Label htmlFor="vehicle_qnt">Vehicle Qty</Label>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <UnitInputGroup
              id="vehicle_qnt"
              step={VEHICLE_QNT_UNIT_STEP[values.vehicle_qnt_unit]}
              value={values.vehicle_qnt}
              suffix={values.vehicle_qnt_unit}
              onChange={(value) => onFieldChange("vehicle_qnt", value)}
            />
          </div>
          <Select
            value={values.vehicle_qnt_unit}
            onValueChange={(unit) => onUnitChange?.(unit as "KL" | "MT")}
          >
            <SelectTrigger aria-label="Unit" className="w-20 shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={VEHICLE_QNT_UNIT.KL}>KL</SelectItem>
              <SelectItem value={VEHICLE_QNT_UNIT.MT}>MT</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </EntryFormField>

      <EntryFormField>
        <Label htmlFor="rtkm">RTKM</Label>
        <UnitInputGroup
          id="rtkm"
          value={values.rtkm}
          suffix="km"
          onChange={(value) => onFieldChange("rtkm", value)}
        />
      </EntryFormField>
    </EntryFormSectionCard>
  );
}
