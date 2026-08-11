"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OTHER_OPTION_LABEL } from "@/lib/constants/entry-form";

type LockedListFieldProps = {
  id: string;
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  onValueSelected: (value: string) => void;
  onCustomValueSaved: (value: string) => void;
};

export function LockedListField({
  id,
  label,
  value,
  options,
  placeholder,
  onValueSelected,
  onCustomValueSaved,
}: LockedListFieldProps) {
  const [showOtherInput, setShowOtherInput] = useState(false);
  const [otherValue, setOtherValue] = useState("");

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={showOtherInput ? OTHER_OPTION_LABEL : value}
        onValueChange={(selected) => {
          if (selected === OTHER_OPTION_LABEL) {
            setShowOtherInput(true);
            onValueSelected("");
          } else {
            setShowOtherInput(false);
            onValueSelected(selected);
          }
        }}
      >
        <SelectTrigger id={id} aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
          <SelectItem value={OTHER_OPTION_LABEL}>{OTHER_OPTION_LABEL}</SelectItem>
        </SelectContent>
      </Select>
      {showOtherInput && (
        <div className="flex gap-2">
          <Input
            placeholder="New value"
            value={otherValue}
            onChange={(event) => setOtherValue(event.target.value)}
          />
          <Button
            type="button"
            onClick={() => {
              const trimmed = otherValue.trim();
              if (!trimmed) return;
              onCustomValueSaved(trimmed);
              onValueSelected(trimmed);
              setShowOtherInput(false);
              setOtherValue("");
            }}
          >
            Save
          </Button>
        </div>
      )}
    </div>
  );
}
