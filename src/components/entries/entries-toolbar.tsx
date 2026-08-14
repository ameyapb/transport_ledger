"use client";

import { Filter, Search, Rows3, Rows4, AlignJustify, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ENTRIES_SEARCH_PLACEHOLDER, EXPORT_FILTER_ACTIVE_LABEL, EXPORT_FILTER_CLEAR_LABEL } from "@/lib/constants/entries-filter";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_LABEL, type TableRowDensity } from "@/lib/constants/table-density";
import { type ExportColumnKey } from "@/lib/constants/export-columns";
import { cn } from "@/lib/utils";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
import { PanelSectionCard } from "./panel-section-card";
import { ColumnVisibilityPopover } from "./column-visibility-popover";
import { FiltersPopover } from "./filters-popover";
import { ActiveFilterChips } from "./active-filter-chips";

type EntriesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  rowDensity: TableRowDensity;
  onRowDensityChange: (value: TableRowDensity) => void;
  isExportFilterActive: boolean;
  onClearExportFilter: () => void;
  visibleColumnKeys: ExportColumnKey[];
  onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void;
  columnFilters: ColumnFilter[];
  onColumnFiltersChange: (filters: ColumnFilter[]) => void;
};

const DENSITY_OPTIONS: { value: TableRowDensity; Icon: typeof Rows3 }[] = [
  { value: TABLE_ROW_DENSITY.COMFORTABLE, Icon: Rows3 },
  { value: TABLE_ROW_DENSITY.COMPACT, Icon: Rows4 },
  { value: TABLE_ROW_DENSITY.ULTRA_COMPACT, Icon: AlignJustify },
];

export function EntriesToolbar({
  search,
  onSearchChange,
  rowDensity,
  onRowDensityChange,
  isExportFilterActive,
  onClearExportFilter,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  columnFilters,
  onColumnFiltersChange,
}: EntriesToolbarProps) {
  return (
    <PanelSectionCard icon={Filter} title="Filter entries">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 p-3.5">
        {isExportFilterActive && (
          <Badge variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
            {EXPORT_FILTER_ACTIVE_LABEL}
            <button
              type="button"
              aria-label={EXPORT_FILTER_CLEAR_LABEL}
              onClick={onClearExportFilter}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          </Badge>
        )}

        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Label htmlFor="entries-search" className="sr-only">
            Search
          </Label>
          <Input
            id="entries-search"
            aria-label="Search"
            placeholder={ENTRIES_SEARCH_PLACEHOLDER}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className="h-10 border-transparent bg-muted pl-9.5 text-[13.5px] shadow-none focus-visible:border-ring focus-visible:bg-background"
          />
        </div>

        <FiltersPopover columnFilters={columnFilters} onColumnFiltersChange={onColumnFiltersChange} />

        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden items-center gap-0.5 rounded-full bg-muted p-0.5 sm:flex" role="group" aria-label="Row density">
            {DENSITY_OPTIONS.map(({ value, Icon }) => (
              <button
                key={value}
                type="button"
                aria-label={TABLE_ROW_DENSITY_LABEL[value]}
                aria-pressed={rowDensity === value}
                onClick={() => onRowDensityChange(value)}
                className={cn(
                  "flex size-7 items-center justify-center rounded-full transition-colors",
                  rowDensity === value
                    ? "bg-background text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.75" />
              </button>
            ))}
          </div>

          <div className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />

          <ColumnVisibilityPopover
            visibleColumnKeys={visibleColumnKeys}
            onVisibleColumnKeysChange={onVisibleColumnKeysChange}
          />
        </div>
      </div>

      {columnFilters.length > 0 && (
        <div className="border-t border-border p-3">
          <ActiveFilterChips columnFilters={columnFilters} onColumnFiltersChange={onColumnFiltersChange} />
        </div>
      )}
    </PanelSectionCard>
  );
}
