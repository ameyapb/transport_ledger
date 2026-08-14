"use client";

import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EXPORT_COLUMNS } from "@/lib/constants/export-columns";
import { ACTIVE_FILTER_REMOVE_LABEL, ENTRIES_FILTER_STATUS_OPTIONS } from "@/lib/constants/entries-filter";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

export function describeColumnFilter(filter: ColumnFilter): string {
  const column = EXPORT_COLUMNS.find((candidate) => candidate.key === filter.columnKey);
  const label = column?.label ?? filter.columnKey;

  if (filter.type === "date-range" && typeof filter.value === "object") {
    const { from, to } = filter.value;
    if (from && to) return `${label}: ${from} to ${to}`;
    if (from) return `${label}: from ${from}`;
    if (to) return `${label}: to ${to}`;
    return label;
  }

  if (filter.type === "enum" && typeof filter.value === "string") {
    const enumLabel = ENTRIES_FILTER_STATUS_OPTIONS.find((option) => option.value === filter.value)?.label;
    return `${label}: ${enumLabel ?? filter.value}`;
  }

  return `${label}: ${filter.value}`;
}

type ActiveFilterChipsProps = {
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

export function ActiveFilterChips({ columnFilters, onColumnFiltersChange }: ActiveFilterChipsProps) {
  if (columnFilters.length === 0) return null;

  function removeFilter(index: number) {
    onColumnFiltersChange(columnFilters.filter((_, existingIndex) => existingIndex !== index));
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {columnFilters.map((filter, index) => (
        <Badge key={`${filter.columnKey}-${index}`} variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
          {describeColumnFilter(filter)}
          <button
            type="button"
            aria-label={ACTIVE_FILTER_REMOVE_LABEL}
            onClick={() => removeFilter(index)}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </Badge>
      ))}
    </div>
  );
}
