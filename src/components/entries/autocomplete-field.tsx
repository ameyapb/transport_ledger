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
  disabled?: boolean;
};

export function AutocompleteField({
  label,
  value,
  onChange,
  suggestions,
  placeholder,
  uppercase = false,
  invalid = false,
  disabled = false,
}: AutocompleteFieldProps) {
  const [open, setOpen] = useState(false);
  const [highlightedValue, setHighlightedValue] = useState("");
  const fieldId = `autocomplete-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const anchorRef = useRef<HTMLInputElement | null>(null);
  const isShowingSuggestions = !disabled && open && value.trim().length > 0 && suggestions.length > 0;
  const activeHighlight = suggestions.includes(highlightedValue) ? highlightedValue : suggestions[0];

  function handleInputChange(next: string) {
    onChange(uppercase ? next.toUpperCase() : next);
  }

  function moveHighlight(offset: number) {
    const currentIndex = suggestions.indexOf(activeHighlight);
    const nextIndex = Math.min(Math.max(currentIndex + offset, 0), suggestions.length - 1);
    setHighlightedValue(suggestions[nextIndex]);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!isShowingSuggestions) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      onChange(activeHighlight ?? value);
      setOpen(false);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={fieldId}>{label}</Label>
      <Popover open={isShowingSuggestions} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <Input
            ref={anchorRef}
            id={fieldId}
            value={value}
            placeholder={placeholder}
            aria-invalid={invalid}
            disabled={disabled}
            onChange={(event) => {
              handleInputChange(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onKeyDown={handleKeyDown}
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
          <Command value={activeHighlight} onValueChange={setHighlightedValue}>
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
