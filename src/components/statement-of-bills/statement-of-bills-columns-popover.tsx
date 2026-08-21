"use client";

import { useState } from "react";
import { Columns3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  STATEMENT_OF_BILLS_COLUMNS,
  type StatementOfBillColumnKey,
} from "@/lib/constants/statement-of-bills-columns";

const COLUMNS_POPOVER_TRIGGER_LABEL = "Columns";
const COLUMNS_POPOVER_TITLE = "Visible columns";
const COLUMNS_POPOVER_SEARCH_PLACEHOLDER = "Filter columns...";

type StatementOfBillsColumnsPopoverProps = {
  visibleColumnKeys: StatementOfBillColumnKey[];
  onVisibleColumnKeysChange: (keys: StatementOfBillColumnKey[]) => void;
};

export function StatementOfBillsColumnsPopover({
  visibleColumnKeys,
  onVisibleColumnKeysChange,
}: StatementOfBillsColumnsPopoverProps) {
  const [search, setSearch] = useState("");

  const filteredColumns = STATEMENT_OF_BILLS_COLUMNS.filter((column) =>
    column.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function toggleColumn(key: StatementOfBillColumnKey) {
    const isVisible = visibleColumnKeys.includes(key);
    onVisibleColumnKeysChange(
      isVisible ? visibleColumnKeys.filter((current) => current !== key) : [...visibleColumnKeys, key],
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Columns3 className="size-3.5" />
          {COLUMNS_POPOVER_TRIGGER_LABEL}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <p className="mb-2 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {COLUMNS_POPOVER_TITLE}
        </p>
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={COLUMNS_POPOVER_SEARCH_PLACEHOLDER}
          className="mb-2"
        />
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {filteredColumns.map((column) => (
            <label key={column.key} className="flex items-center gap-2 px-1 py-1 text-sm">
              <Checkbox
                checked={visibleColumnKeys.includes(column.key)}
                onCheckedChange={() => toggleColumn(column.key)}
                aria-label={column.label}
              />
              {column.label}
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
