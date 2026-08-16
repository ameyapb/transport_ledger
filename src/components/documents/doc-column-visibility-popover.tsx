"use client";

import { useState } from "react";
import { Columns3, Plus, Settings2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { addDocColumn } from "@/lib/actions/add-doc-column";
import {
  DOC_COLUMN_TYPES,
  DOC_COLUMNS_POPOVER_ADD_COLUMN_LABEL,
  DOC_COLUMNS_POPOVER_SELECT_ALL_LABEL,
  DOC_COLUMNS_POPOVER_TITLE,
  DOC_COLUMNS_POPOVER_TRIGGER_LABEL,
  DOC_MANAGE_COLUMNS_BUTTON_LABEL,
  type DocColumnTypeValue,
} from "@/lib/constants/documents";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const DOC_COLUMN_TYPE_LABELS: Record<DocColumnTypeValue, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
};

const ADD_COLUMN_SUCCESS_MESSAGE = "Column added";
const DEFAULT_COLUMN_TYPE: DocColumnTypeValue = "text";

type DocColumnVisibilityPopoverProps = {
  partitionId: string;
  columns: DocColumn[];
  visibleColumnKeys: string[];
  onVisibleColumnKeysChange: (keys: string[]) => void;
  isAdmin: boolean;
  onManageColumnsClick: () => void;
};

export function DocColumnVisibilityPopover({
  partitionId,
  columns,
  visibleColumnKeys,
  onVisibleColumnKeysChange,
  isAdmin,
  onManageColumnsClick,
}: DocColumnVisibilityPopoverProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isAddColumnFormOpen, setIsAddColumnFormOpen] = useState(false);
  const [columnLabel, setColumnLabel] = useState("");
  const [columnType, setColumnType] = useState<DocColumnTypeValue>(DEFAULT_COLUMN_TYPE);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function toggleColumn(key: string, checked: boolean) {
    onVisibleColumnKeysChange(
      checked ? [...visibleColumnKeys, key] : visibleColumnKeys.filter((existingKey) => existingKey !== key),
    );
  }

  function resetAddColumnForm() {
    setIsAddColumnFormOpen(false);
    setColumnLabel("");
    setColumnType(DEFAULT_COLUMN_TYPE);
  }

  async function handleAddColumnSubmit() {
    setIsSubmitting(true);
    const result = await addDocColumn({ partitionId, label: columnLabel, type: columnType });
    setIsSubmitting(false);

    if (!result.success) {
      toast.error(result.error);
      return;
    }

    toast.success(ADD_COLUMN_SUCCESS_MESSAGE);
    router.refresh();
    resetAddColumnForm();
  }

  function handleOpenChange(nextOpen: boolean) {
    setIsOpen(nextOpen);
    if (!nextOpen) resetAddColumnForm();
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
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

        <div className="border-t border-border p-2">
          {isAddColumnFormOpen ? (
            <div className="flex flex-col gap-2 p-1">
              <Label htmlFor="new-doc-column-label" className="sr-only">
                Column label
              </Label>
              <Input
                id="new-doc-column-label"
                aria-label="Column label"
                placeholder="Column label"
                value={columnLabel}
                onChange={(event) => setColumnLabel(event.target.value)}
                className="h-8 text-[12.5px]"
                autoFocus
              />
              <Select value={columnType} onValueChange={(value) => setColumnType(value as DocColumnTypeValue)}>
                <SelectTrigger aria-label="Column type" className="h-8 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DOC_COLUMN_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {DOC_COLUMN_TYPE_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" className="flex-1" onClick={handleAddColumnSubmit} disabled={isSubmitting}>
                  Add
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={resetAddColumnForm}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors hover:bg-accent"
              onClick={() => setIsAddColumnFormOpen(true)}
            >
              <Plus className="size-3.5" />
              {DOC_COLUMNS_POPOVER_ADD_COLUMN_LABEL}
            </button>
          )}

          {isAdmin && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium text-destructive transition-colors hover:bg-destructive/10"
              onClick={() => {
                setIsOpen(false);
                onManageColumnsClick();
              }}
            >
              <Settings2 className="size-3.5" />
              {DOC_MANAGE_COLUMNS_BUTTON_LABEL}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
