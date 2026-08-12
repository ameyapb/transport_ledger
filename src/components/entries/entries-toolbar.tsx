"use client";

import { Filter, Search, Rows3, Rows4, AlignJustify, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ENTRIES_FILTER_STATUS_OPTIONS,
  ENTRIES_SEARCH_PLACEHOLDER,
  EXPORT_FILTER_ACTIVE_LABEL,
  EXPORT_FILTER_CLEAR_LABEL,
} from "@/lib/constants/entries-filter";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_LABEL, type TableRowDensity } from "@/lib/constants/table-density";
import { cn } from "@/lib/utils";
import type { EntriesStatusFilterValue } from "@/lib/entries/filter-entries";
import { PanelSectionCard } from "./panel-section-card";

type EntriesToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  paymentStatus: EntriesStatusFilterValue;
  onPaymentStatusChange: (value: EntriesStatusFilterValue) => void;
  tollStatus: EntriesStatusFilterValue;
  onTollStatusChange: (value: EntriesStatusFilterValue) => void;
  rowDensity: TableRowDensity;
  onRowDensityChange: (value: TableRowDensity) => void;
  isExportFilterActive: boolean;
  onClearExportFilter: () => void;
};

const DENSITY_OPTIONS: { value: TableRowDensity; Icon: typeof Rows3 }[] = [
  { value: TABLE_ROW_DENSITY.COMFORTABLE, Icon: Rows3 },
  { value: TABLE_ROW_DENSITY.COMPACT, Icon: Rows4 },
  { value: TABLE_ROW_DENSITY.ULTRA_COMPACT, Icon: AlignJustify },
];

export function EntriesToolbar({
  search,
  onSearchChange,
  paymentStatus,
  onPaymentStatusChange,
  tollStatus,
  onTollStatusChange,
  rowDensity,
  onRowDensityChange,
  isExportFilterActive,
  onClearExportFilter,
}: EntriesToolbarProps) {
  return (
    <PanelSectionCard icon={Filter} title="Filter entries">
      <div className="flex flex-wrap items-end gap-3.5 p-4">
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

        <div className="flex min-w-80 flex-1 flex-col gap-1.5">
          <Label htmlFor="entries-search">Search</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="entries-search"
              aria-label="Search"
              placeholder={ENTRIES_SEARCH_PLACEHOLDER}
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-payment-status-filter">Payment Status</Label>
          <Select
            value={paymentStatus}
            onValueChange={(value) => onPaymentStatusChange(value as EntriesStatusFilterValue)}
          >
            <SelectTrigger id="entries-payment-status-filter" aria-label="Payment Status" className="min-w-37">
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
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-toll-status-filter">Toll Status</Label>
          <Select value={tollStatus} onValueChange={(value) => onTollStatusChange(value as EntriesStatusFilterValue)}>
            <SelectTrigger id="entries-toll-status-filter" aria-label="Toll Status" className="min-w-37">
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
        </div>

        <div className="hidden items-center border border-border-strong sm:flex" role="group" aria-label="Row density">
          {DENSITY_OPTIONS.map(({ value, Icon }, index) => (
            <button
              key={value}
              type="button"
              aria-label={TABLE_ROW_DENSITY_LABEL[value]}
              aria-pressed={rowDensity === value}
              onClick={() => onRowDensityChange(value)}
              className={cn(
                "flex size-8.5 items-center justify-center",
                index > 0 && "border-l border-border-strong",
                rowDensity === value ? "bg-accent text-primary" : "text-muted-foreground hover:bg-accent",
              )}
            >
              <Icon className="size-3.75" />
            </button>
          ))}
        </div>
      </div>
    </PanelSectionCard>
  );
}
