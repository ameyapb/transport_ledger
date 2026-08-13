"use client";

import { useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";

type AutocompleteFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  suggestions: string[];
  placeholder?: string;
  uppercase?: boolean;
  invalid?: boolean;
};

export function AutocompleteField({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  uppercase = false,
  invalid = false,
}: AutocompleteFieldProps) {
  const [open, setOpen] = useState(false);
  const fieldId = `autocomplete-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const anchorRef = useRef<HTMLInputElement | null>(null);

  function handleInputChange(next: string) {
    onChange(uppercase ? next.toUpperCase() : next);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Popover open={open && value.trim().length > 0 && suggestions.length > 0} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <Input
            ref={anchorRef}
            id={fieldId}
            value={value}
            placeholder={placeholder}
            aria-invalid={invalid}
            onChange={(event) => {
              handleInputChange(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            autoComplete="off"
          />
        </PopoverAnchor>
        <PopoverContent
          align="start"
          className="p-0"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (event.target === anchorRef.current) event.preventDefault();
          }}
        >
          <Command>
            <CommandList>
              <CommandEmpty>No matches</CommandEmpty>
              <CommandGroup>
                {suggestions.map((suggestion) => (
                  <CommandItem
                    key={suggestion}
                    value={suggestion}
                    onSelect={() => {
                      onChange(suggestion);
                      setOpen(false);
                    }}
                  >
                    {suggestion}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
