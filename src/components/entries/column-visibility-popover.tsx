"use client";

import { useMemo, useState } from "react";
import { Columns3 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  COLUMN_GROUP_LABEL,
  EXPORT_COLUMNS,
  EXPORT_COLUMN_KEYS,
  type ColumnGroup,
  type ExportColumnDefinition,
  type ExportColumnKey,
} from "@/lib/constants/export-columns";
import {
  COLUMNS_POPOVER_SEARCH_PLACEHOLDER,
  COLUMNS_POPOVER_TITLE,
  COLUMNS_POPOVER_TRIGGER_LABEL,
  EXPORT_DIALOG_CLEAR_ALL_LABEL,
  EXPORT_DIALOG_SELECT_ALL_LABEL,
} from "@/lib/constants/entries-filter";

const COLUMN_GROUPS_IN_DISPLAY_ORDER: ColumnGroup[] = Array.from(
  new Set(EXPORT_COLUMNS.map((column) => column.group)),
);

function groupColumns(columns: ExportColumnDefinition[]): { group: ColumnGroup; columns: ExportColumnDefinition[] }[] {
  return COLUMN_GROUPS_IN_DISPLAY_ORDER.map((group) => ({
    group,
    columns: columns.filter((column) => column.group === group),
  })).filter((entry) => entry.columns.length > 0);
}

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

  const columnGroups = useMemo(() => groupColumns(visibleColumns), [visibleColumns]);

  function toggleColumn(key: ExportColumnKey, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  const selectionRatio = visibleColumnKeys.length / EXPORT_COLUMNS.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline">
          <Columns3 className="size-3.5" />
          {COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(72rem,calc(100vw-2rem))] gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-border px-4 py-3">
          <span className="text-[13px] font-semibold">{COLUMNS_POPOVER_TITLE}</span>
          <div className="flex flex-col items-end gap-1">
            <span className="font-mono text-[12px] font-semibold tabular-nums">
              {visibleColumnKeys.length}
              <span className="font-normal text-muted-foreground"> / {EXPORT_COLUMNS.length}</span>
            </span>
            <div className="h-[3px] w-28 bg-border-strong">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${Math.round(selectionRatio * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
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

        <div className="grid max-h-[26rem] grid-cols-2 gap-x-5 overflow-y-auto px-4 py-3 sm:grid-cols-3 lg:grid-cols-6">
          {columnGroups.map(({ group, columns }) => (
            <div key={group} className="min-w-0">
              <div className="flex items-center gap-2 pb-1.5 pt-2 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-primary first:pt-0">
                {COLUMN_GROUP_LABEL[group]}
                <span className="h-px flex-1 bg-border" aria-hidden="true" />
              </div>
              {columns.map((column) => (
                <label
                  key={column.key}
                  className="flex items-center gap-2 px-1 py-1.5 text-[12px] transition-colors hover:bg-accent"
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
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
