"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CellSaveIndicator } from "./cell-save-indicator";
import { useDocCellAutosave } from "@/hooks/use-doc-cell-autosave";
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { DOC_CELL_DEBOUNCE_MS, DOCUMENT_STATUS_BADGE_VARIANT, DOCUMENT_STATUS_LABEL } from "@/lib/constants/documents-ui";
import type { DocColumn, DocRow } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";

type DocumentCellProps = {
  row: DocRow;
  column: DocColumn;
  isAgeColumn: boolean;
  warnDays: number;
  editable: boolean;
  isRowEditing: boolean;
  rowLabel: string;
};

export function DocumentCell({ row, column, isAgeColumn, warnDays, editable, isRowEditing, rowLabel }: DocumentCellProps) {
  const initialValue = row.values[column.key] ?? "";
  const { value, status, onChange, commitNow } = useDocCellAutosave({
    rowId: row.id,
    columnKey: column.key,
    initialValue,
    debounceMs: DOC_CELL_DEBOUNCE_MS,
    rowLabel,
    columnLabel: column.label,
  });

  // "today" is a server/client clock-skew hazard for SSR hydration, so the status badge
  // is computed client-side only, after mount, keeping the first paint hydration-safe.
  const [hasMounted, setHasMounted] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mount gate is the intentional hydration-safety fix, not a synchronization bug (see comment above)
    setHasMounted(true);
  }, []);

  const dateStatus =
    column.type === "date" && hasMounted
      ? isAgeColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays)
      : "none";
  const badgeVariant = DOCUMENT_STATUS_BADGE_VARIANT[dateStatus];

  if (!editable || !isRowEditing) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[13px]">{initialValue}</span>
        {editable && column.type === "date" && badgeVariant && (
          <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[dateStatus]}</Badge>
        )}
      </div>
    );
  }

  if (column.type === "date") {
    return (
      <div className="flex items-center gap-2">
        <Input
          type="date"
          aria-label={column.label}
          value={value}
          className={cn("h-8 w-36", status === "error" && "border-destructive")}
          onChange={(event) => commitNow(event.target.value)}
        />
        {badgeVariant && <Badge variant={badgeVariant}>{DOCUMENT_STATUS_LABEL[dateStatus]}</Badge>}
        <CellSaveIndicator status={status} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <Input
        type={column.type === "number" ? "number" : "text"}
        aria-label={column.label}
        value={value}
        className={cn("h-8 w-full", status === "error" && "border-destructive")}
        onChange={(event) => onChange(event.target.value)}
      />
      <CellSaveIndicator status={status} />
    </div>
  );
}
