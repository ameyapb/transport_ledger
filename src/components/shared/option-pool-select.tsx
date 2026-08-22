"use client";

import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { addBillOptionPoolValue } from "@/lib/actions/add-bill-option-pool-value";
import type { BillOptionPoolRow, BillOptionPoolType } from "@/lib/supabase/queries/bill-option-pools";
import {
  OPTION_POOL_SELECT_ADD_NEW_LABEL,
  OPTION_POOL_SELECT_CANCEL_LABEL,
  OPTION_POOL_SELECT_CONFIRM_LABEL,
  OPTION_POOL_SELECT_MODE_ONCE_LABEL,
  OPTION_POOL_SELECT_MODE_SAVE_LABEL,
  OPTION_POOL_SELECT_NEW_VALUE_PLACEHOLDER,
} from "@/lib/constants/bill-option-pools";

const ADD_NEW_SENTINEL = "__add_new__";

export type OptionPoolSelectValue = {
  label: string;
  metadata: Record<string, string>;
};

type OptionPoolSelectExtraField = { key: string; label: string; multiline?: boolean };

type OptionPoolSelectMode = "save" | "once";

type OptionPoolSelectProps = {
  poolType: BillOptionPoolType;
  options: BillOptionPoolRow[];
  value: OptionPoolSelectValue | null;
  onChange: (value: OptionPoolSelectValue) => void;
  onOptionAdded: (newOption: BillOptionPoolRow) => void;
  extraFields?: OptionPoolSelectExtraField[];
  disabled?: boolean;
};

function buildEmptyExtraFieldValues(extraFields: OptionPoolSelectExtraField[]): Record<string, string> {
  return Object.fromEntries(extraFields.map((field) => [field.key, ""]));
}

export function OptionPoolSelect({
  poolType,
  options,
  value,
  onChange,
  onOptionAdded,
  extraFields = [],
  disabled,
}: OptionPoolSelectProps) {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [extraFieldValues, setExtraFieldValues] = useState<Record<string, string>>(() =>
    buildEmptyExtraFieldValues(extraFields),
  );
  const [mode, setMode] = useState<OptionPoolSelectMode>("save");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetAddNewState() {
    setIsAddingNew(false);
    setNewLabel("");
    setExtraFieldValues(buildEmptyExtraFieldValues(extraFields));
    setMode("save");
    setError(null);
  }

  function handleSelectChange(selected: string) {
    if (selected === ADD_NEW_SENTINEL) {
      setIsAddingNew(true);
      return;
    }
    const option = options.find((candidate) => candidate.label === selected);
    if (option) onChange({ label: option.label, metadata: option.metadata });
  }

  async function handleConfirmAddNew() {
    const trimmedLabel = newLabel.trim();
    if (trimmedLabel.length === 0) return;

    if (mode === "once") {
      onChange({ label: trimmedLabel, metadata: extraFieldValues });
      resetAddNewState();
      return;
    }

    setIsSubmitting(true);
    setError(null);
    const result = await addBillOptionPoolValue(poolType, trimmedLabel, extraFieldValues);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    const newRow: BillOptionPoolRow = { id: result.id, pool_type: poolType, label: trimmedLabel, metadata: extraFieldValues };
    onOptionAdded(newRow);
    onChange({ label: trimmedLabel, metadata: extraFieldValues });
    resetAddNewState();
  }

  if (isAddingNew) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-input p-3">
        <Label htmlFor="option-pool-select-new-value">New value</Label>
        <Input
          id="option-pool-select-new-value"
          aria-label="New value"
          placeholder={OPTION_POOL_SELECT_NEW_VALUE_PLACEHOLDER}
          value={newLabel}
          onChange={(event) => setNewLabel(event.target.value)}
        />
        {extraFields.map((field) => (
          <div key={field.key} className="flex flex-col gap-1.5">
            <Label htmlFor={`option-pool-select-extra-${field.key}`}>{field.label}</Label>
            {field.multiline ? (
              <Textarea
                id={`option-pool-select-extra-${field.key}`}
                aria-label={field.label}
                value={extraFieldValues[field.key] ?? ""}
                onChange={(event) =>
                  setExtraFieldValues((current) => ({ ...current, [field.key]: event.target.value }))
                }
              />
            ) : (
              <Input
                id={`option-pool-select-extra-${field.key}`}
                aria-label={field.label}
                value={extraFieldValues[field.key] ?? ""}
                onChange={(event) =>
                  setExtraFieldValues((current) => ({ ...current, [field.key]: event.target.value }))
                }
              />
            )}
          </div>
        ))}
        <RadioGroup value={mode} onValueChange={(next) => setMode(next as OptionPoolSelectMode)}>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="save" id="option-pool-select-mode-save" />
            <Label htmlFor="option-pool-select-mode-save">{OPTION_POOL_SELECT_MODE_SAVE_LABEL}</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem value="once" id="option-pool-select-mode-once" />
            <Label htmlFor="option-pool-select-mode-once">{OPTION_POOL_SELECT_MODE_ONCE_LABEL}</Label>
          </div>
        </RadioGroup>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={resetAddNewState}>
            {OPTION_POOL_SELECT_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleConfirmAddNew} disabled={isSubmitting}>
            {OPTION_POOL_SELECT_CONFIRM_LABEL}
          </Button>
        </div>
      </div>
    );
  }

  const isValueOutsidePool = value !== null && !options.some((option) => option.label === value.label);
  const onceOnlyOption: BillOptionPoolRow | null =
    isValueOutsidePool && value ? { id: "once-only-value", pool_type: poolType, label: value.label, metadata: value.metadata } : null;
  const renderedOptions = onceOnlyOption ? [onceOnlyOption, ...options] : options;

  return (
    <Select value={value?.label ?? ""} onValueChange={handleSelectChange} disabled={disabled}>
      <SelectTrigger>
        <SelectValue placeholder="Select..." />
      </SelectTrigger>
      <SelectContent>
        {renderedOptions.map((option) => (
          <SelectItem key={option.label} value={option.label}>
            {option.label}
          </SelectItem>
        ))}
        <SelectItem value={ADD_NEW_SENTINEL}>{OPTION_POOL_SELECT_ADD_NEW_LABEL}</SelectItem>
      </SelectContent>
    </Select>
  );
}
