"use client";

import { useMemo, useState } from "react";
import { Filter as FilterIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  COLUMN_GROUP_LABEL,
  EXPORT_COLUMNS,
  type ColumnGroup,
  type ExportColumnDefinition,
  type ExportColumnKey,
} from "@/lib/constants/export-columns";
import {
  ENTRIES_FILTER_STATUS_OPTIONS,
  FILTERS_POPOVER_CLEAR_ALL_LABEL,
  FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER,
  FILTERS_POPOVER_TITLE,
  FILTERS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/entries-filter";
import { ENTRIES_STATUS_FILTER_ALL, type ColumnFilter, type ColumnFilterDateRangeValue } from "@/lib/entries/filter-entries";

const FILTERABLE_COLUMNS = EXPORT_COLUMNS.filter((column) => column.key !== "sr_no");

const GROUPS_IN_DISPLAY_ORDER: ColumnGroup[] = Array.from(new Set(FILTERABLE_COLUMNS.map((c) => c.group)));

function groupFilterableColumns(
  columns: ExportColumnDefinition[],
): { group: ColumnGroup; columns: ExportColumnDefinition[] }[] {
  return GROUPS_IN_DISPLAY_ORDER.map((group) => ({
    group,
    columns: columns.filter((column) => column.group === group),
  })).filter((entry) => entry.columns.length > 0);
}

type FiltersPopoverProps = {
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

export function FiltersPopover({ columnFilters, onColumnFiltersChange }: FiltersPopoverProps) {
  const [fieldSearch, setFieldSearch] = useState("");

  const visibleColumns = useMemo(() => {
    const query = fieldSearch.trim().toLowerCase();
    if (!query) return FILTERABLE_COLUMNS;
    return FILTERABLE_COLUMNS.filter((column) => column.label.toLowerCase().includes(query));
  }, [fieldSearch]);

  const columnGroups = useMemo(() => groupFilterableColumns(visibleColumns), [visibleColumns]);

  function findFilter(columnKey: ExportColumnKey): ColumnFilter | undefined {
    return columnFilters.find((filter) => filter.columnKey === columnKey);
  }

  function setTextFilter(columnKey: ExportColumnKey, value: string) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (value.trim().length === 0) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "text", value }]);
  }

  function setEnumFilter(columnKey: ExportColumnKey, value: string) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (value === ENTRIES_STATUS_FILTER_ALL) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "enum", value }]);
  }

  function setDateRangeFilter(columnKey: ExportColumnKey, range: ColumnFilterDateRangeValue) {
    const withoutColumn = columnFilters.filter((filter) => filter.columnKey !== columnKey);
    if (!range.from && !range.to) {
      onColumnFiltersChange(withoutColumn);
      return;
    }
    onColumnFiltersChange([...withoutColumn, { columnKey, type: "date-range", value: range }]);
  }

  const activeFilterCount = columnFilters.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          <FilterIcon className="size-3.5" />
          {FILTERS_POPOVER_TRIGGER_LABEL}
          {activeFilterCount > 0 && (
            <span
              aria-hidden="true"
              className="flex size-4 items-center justify-center rounded-full bg-primary font-mono text-[10px] font-semibold text-primary-foreground"
            >
              {activeFilterCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[28.75rem] gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
          <span className="text-[13px] font-semibold">{FILTERS_POPOVER_TITLE}</span>
          <button
            type="button"
            disabled={activeFilterCount === 0}
            className="text-[11px] font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
            onClick={() => onColumnFiltersChange([])}
          >
            {FILTERS_POPOVER_CLEAR_ALL_LABEL}
          </button>
        </div>

        <div className="border-b border-border px-4 py-2.5">
          <Input
            value={fieldSearch}
            onChange={(event) => setFieldSearch(event.target.value)}
            placeholder={FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER}
            aria-label={FILTERS_POPOVER_FIELD_SEARCH_PLACEHOLDER}
            className="h-7 text-xs"
          />
        </div>

        <div className="max-h-[24rem] overflow-y-auto px-4 py-3">
          {columnGroups.map(({ group, columns }) => (
            <div key={group}>
              <div className="flex items-center gap-2 pb-1.5 pt-3 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-primary first:pt-0">
                {COLUMN_GROUP_LABEL[group]}
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
              {columns.map((column) => (
                <div key={column.key} className="flex items-center gap-2.5 py-1">
                  <span className="w-29.5 shrink-0 truncate text-[12px] text-muted-foreground">{column.label}</span>
                  {column.filterType === "text" && (
                    <Input
                      value={(findFilter(column.key)?.value as string) ?? ""}
                      onChange={(event) => setTextFilter(column.key, event.target.value)}
                      aria-label={column.label}
                      className="h-7 flex-1 text-xs"
                    />
                  )}
                  {column.filterType === "enum" && (
                    <Select
                      value={(findFilter(column.key)?.value as string) ?? ENTRIES_STATUS_FILTER_ALL}
                      onValueChange={(value) => setEnumFilter(column.key, value)}
                    >
                      <SelectTrigger aria-label={column.label} className="h-7 flex-1 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ENTRIES_FILTER_STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {column.filterType === "date-range" && (
                    <div className="flex flex-1 gap-1.5">
                      <Label htmlFor={`${column.key}-from`} className="sr-only">
                        {`${column.label} from`}
                      </Label>
                      <Input
                        id={`${column.key}-from`}
                        type="date"
                        value={(findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.from ?? ""}
                        onChange={(event) =>
                          setDateRangeFilter(column.key, {
                            from: event.target.value || undefined,
                            to: (findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.to,
                          })
                        }
                        className="h-7 flex-1 text-xs"
                      />
                      <Label htmlFor={`${column.key}-to`} className="sr-only">
                        {`${column.label} to`}
                      </Label>
                      <Input
                        id={`${column.key}-to`}
                        type="date"
                        value={(findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.to ?? ""}
                        onChange={(event) =>
                          setDateRangeFilter(column.key, {
                            from: (findFilter(column.key)?.value as ColumnFilterDateRangeValue)?.from,
                            to: event.target.value || undefined,
                          })
                        }
                        className="h-7 flex-1 text-xs"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
