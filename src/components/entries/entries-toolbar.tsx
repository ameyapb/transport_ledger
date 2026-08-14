"use client";

import { useState } from "react";
import { Filter, Search, Rows3, Rows4, AlignJustify, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ENTRIES_FILTER_STATUS_OPTIONS,
  ENTRIES_SEARCH_PLACEHOLDER,
  EXPORT_FILTER_ACTIVE_LABEL,
  EXPORT_FILTER_CLEAR_LABEL,
  COLUMN_FILTER_ADD_LABEL,
  COLUMN_FILTER_APPLY_LABEL,
  COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER,
  COLUMN_FILTER_EXCLUDED_KEYS,
  COLUMN_FILTER_REMOVE_LABEL,
  COLUMN_FILTER_VALUE_PLACEHOLDER,
  EXPORT_DIALOG_DATE_FROM_LABEL,
  EXPORT_DIALOG_DATE_TO_LABEL,
} from "@/lib/constants/entries-filter";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_LABEL, type TableRowDensity } from "@/lib/constants/table-density";
import { BILLING_STATUS, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { EXPORT_COLUMNS, type ExportColumnKey } from "@/lib/constants/export-columns";
import { cn } from "@/lib/utils";
import type { ColumnFilter, EntriesStatusFilterValue } from "@/lib/entries/filter-entries";
import { PanelSectionCard } from "./panel-section-card";
import { ColumnVisibilityPopover } from "./column-visibility-popover";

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

const COLUMN_FILTER_SELECTABLE_COLUMNS = EXPORT_COLUMNS.filter(
  (column) => !COLUMN_FILTER_EXCLUDED_KEYS.includes(column.key),
);

const COLUMN_FILTER_ENUM_STATUS_OPTIONS = [
  { value: BILLING_STATUS.PAID, label: BILLING_STATUS_LABEL[BILLING_STATUS.PAID] },
  { value: BILLING_STATUS.PARTIAL, label: BILLING_STATUS_LABEL[BILLING_STATUS.PARTIAL] },
  { value: BILLING_STATUS.PENDING, label: BILLING_STATUS_LABEL[BILLING_STATUS.PENDING] },
];

function describeColumnFilter(filter: ColumnFilter): string {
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
    const enumLabel = COLUMN_FILTER_ENUM_STATUS_OPTIONS.find((option) => option.value === filter.value)?.label;
    return `${label}: ${enumLabel ?? filter.value}`;
  }

  return `${label}: ${filter.value}`;
}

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
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  columnFilters,
  onColumnFiltersChange,
}: EntriesToolbarProps) {
  const [draftColumnKey, setDraftColumnKey] = useState<ExportColumnKey | "">("");
  const [draftTextValue, setDraftTextValue] = useState("");
  const [draftEnumValue, setDraftEnumValue] = useState<string>(BILLING_STATUS.PAID);
  const [draftDateFrom, setDraftDateFrom] = useState("");
  const [draftDateTo, setDraftDateTo] = useState("");

  const draftColumn = COLUMN_FILTER_SELECTABLE_COLUMNS.find((column) => column.key === draftColumnKey);

  function resetDraft() {
    setDraftColumnKey("");
    setDraftTextValue("");
    setDraftEnumValue(BILLING_STATUS.PAID);
    setDraftDateFrom("");
    setDraftDateTo("");
  }

  function addDraftFilter() {
    if (!draftColumn) return;

    if (draftColumn.filterType === "text") {
      if (draftTextValue.trim().length === 0) return;
      onColumnFiltersChange([...columnFilters, { columnKey: draftColumn.key, type: "text", value: draftTextValue }]);
    } else if (draftColumn.filterType === "enum") {
      onColumnFiltersChange([...columnFilters, { columnKey: draftColumn.key, type: "enum", value: draftEnumValue }]);
    } else {
      if (!draftDateFrom && !draftDateTo) return;
      onColumnFiltersChange([
        ...columnFilters,
        { columnKey: draftColumn.key, type: "date-range", value: { from: draftDateFrom || undefined, to: draftDateTo || undefined } },
      ]);
    }

    resetDraft();
  }

  function removeColumnFilter(index: number) {
    onColumnFiltersChange(columnFilters.filter((_, existingIndex) => existingIndex !== index));
  }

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

        <ColumnVisibilityPopover
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={onVisibleColumnKeysChange}
        />
      </div>

      <div className="flex flex-wrap items-end gap-3 border-t border-border p-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="entries-column-filter-select">{COLUMN_FILTER_ADD_LABEL}</Label>
          <Select value={draftColumnKey} onValueChange={(value) => setDraftColumnKey(value as ExportColumnKey)}>
            <SelectTrigger id="entries-column-filter-select" aria-label={COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER} className="min-w-44">
              <SelectValue placeholder={COLUMN_FILTER_COLUMN_SELECT_PLACEHOLDER} />
            </SelectTrigger>
            <SelectContent>
              {COLUMN_FILTER_SELECTABLE_COLUMNS.map((column) => (
                <SelectItem key={column.key} value={column.key}>
                  {column.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {draftColumn?.filterType === "text" && (
          <Input
            value={draftTextValue}
            onChange={(event) => setDraftTextValue(event.target.value)}
            placeholder={COLUMN_FILTER_VALUE_PLACEHOLDER}
            aria-label={COLUMN_FILTER_VALUE_PLACEHOLDER}
            className="max-w-48"
          />
        )}

        {draftColumn?.filterType === "enum" && (
          <Select value={draftEnumValue} onValueChange={setDraftEnumValue}>
            <SelectTrigger aria-label={COLUMN_FILTER_VALUE_PLACEHOLDER} className="min-w-37">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COLUMN_FILTER_ENUM_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {draftColumn?.filterType === "date-range" && (
          <div className="flex gap-2">
            <Input
              type="date"
              value={draftDateFrom}
              onChange={(event) => setDraftDateFrom(event.target.value)}
              aria-label={EXPORT_DIALOG_DATE_FROM_LABEL}
            />
            <Input
              type="date"
              value={draftDateTo}
              onChange={(event) => setDraftDateTo(event.target.value)}
              aria-label={EXPORT_DIALOG_DATE_TO_LABEL}
            />
          </div>
        )}

        {draftColumn && (
          <Button type="button" variant="outline" onClick={addDraftFilter}>
            {COLUMN_FILTER_APPLY_LABEL}
          </Button>
        )}

        {columnFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {columnFilters.map((filter, index) => (
              <Badge key={`${filter.columnKey}-${index}`} variant="outline" className="h-7 gap-1.5 px-2.5 text-[11px]">
                {describeColumnFilter(filter)}
                <button
                  type="button"
                  aria-label={COLUMN_FILTER_REMOVE_LABEL}
                  onClick={() => removeColumnFilter(index)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}
      </div>
    </PanelSectionCard>
  );
}
