"use client";

import { useMemo, useState } from "react";
import { Columns3 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EXPORT_COLUMNS, EXPORT_COLUMN_KEYS, type ExportColumnKey } from "@/lib/constants/export-columns";
import {
  COLUMNS_POPOVER_SEARCH_PLACEHOLDER,
  COLUMNS_POPOVER_TITLE,
  COLUMNS_POPOVER_TRIGGER_LABEL,
  EXPORT_DIALOG_CLEAR_ALL_LABEL,
  EXPORT_DIALOG_SELECT_ALL_LABEL,
} from "@/lib/constants/entries-filter";

type ColumnVisibilityPopoverProps = {
  visibleColumnKeys: ExportColumnKey[];
  onVisibleColumnKeysChange: (keys: ExportColumnKey[]) => void;
};

export function ColumnVisibilityPopover({
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: ColumnVisibilityPopoverProps) {
  const [columnSearch, setColumnSearch] = useState("");

  const visibleColumns = useMemo(() => {
    const query = columnSearch.trim().toLowerCase();
    if (!query) return EXPORT_COLUMNS;
    return EXPORT_COLUMNS.filter((column) => column.label.toLowerCase().includes(query));
  }, [columnSearch]);

  function toggleColumn(key: ExportColumnKey, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          <Columns3 className="size-3.5" />
          {COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <span className="text-[12px] font-semibold">{COLUMNS_POPOVER_TITLE}</span>
          <span className="font-mono text-[11px] text-muted-foreground">
            {visibleColumnKeys.length} of {EXPORT_COLUMNS.length}
          </span>
        </div>

        <div className="flex items-center gap-3 border-b border-border px-3 py-2">
          <Input
            value={columnSearch}
            onChange={(event) => setColumnSearch(event.target.value)}
            placeholder={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
            aria-label={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
            className="h-7 flex-1 text-xs"
          />
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              className="text-[11px] font-semibold text-primary hover:underline"
              onClick={() => onVisibleColumnKeysChange(EXPORT_COLUMN_KEYS)}
            >
              {EXPORT_DIALOG_SELECT_ALL_LABEL}
            </button>
            <button
              type="button"
              className="text-[11px] font-semibold text-primary hover:underline"
              onClick={() => onVisibleColumnKeysChange([])}
            >
              {EXPORT_DIALOG_CLEAR_ALL_LABEL}
            </button>
          </div>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {visibleColumns.map((column) => (
            <label
              key={column.key}
              className="flex items-center gap-2 px-3 py-1.5 text-[12px] transition-colors hover:bg-accent"
            >
              <Checkbox
                checked={visibleColumnKeys.includes(column.key)}
                onCheckedChange={(checked) => toggleColumn(column.key, checked === true)}
                aria-label={column.label}
              />
              <span className="truncate">{column.label}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
