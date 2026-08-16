"use client";

import { Columns3 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL,
  DOC_COLUMNS_POPOVER_TITLE,
  DOC_COLUMNS_POPOVER_TRIGGER_LABEL,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

type DocColumnVisibilityPopoverProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
};

export function DocColumnVisibilityPopover({
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: DocColumnVisibilityPopoverProps) {
  function toggleColumn(key: string, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Columns3 className="size-3.5" />
          {DOC_COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 gap-0 p-0">
        <div className="flex items-center justify-between gap-4 border-b border-border px-3 py-2.5">
          <span className="text-[13px] font-semibold">{DOC_COLUMNS_POPOVER_TITLE}</span>
          <button
            type="button"
            className="text-[11px] font-semibold text-primary hover:underline"
            onClick={() => onVisibleColumnKeysChange(columns.map((column) => column.key))}
          >
            {DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL}
          </button>
        </div>
        <div className="max-h-[22rem] overflow-y-auto px-3 py-2">
          {columns.map((column) => (
            <label
              key={column.id}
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
      </PopoverContent>
    </Popover>
  );
}
