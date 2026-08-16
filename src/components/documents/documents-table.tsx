"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentCell } from "./document-cell";
import { IgnoreAgeCell } from "./ignore-age-cell";
import { DocumentsTableToolbar } from "./documents-table-toolbar";
import { DeleteDocRowButton } from "./delete-doc-row-button";
import { DeleteDocColumnButton } from "./delete-doc-column-button";
import { bucketExpiryStatus } from "@/lib/documents/expiry-status";
import { bucketVehicleAgeStatus } from "@/lib/documents/vehicle-age-status";
import { formatVehicleAge } from "@/lib/documents/format-vehicle-age";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX } from "@/lib/constants/documents";

const IGNORE_AGE_COLUMN_LABEL = "Ignore Age";
const FALLBACK_ROW_LABEL = "this row";

type DocumentsTableProps = {
  partition: DocPartition;
  warnDays: number;
  editable: boolean;
  isAdmin: boolean;
};

function resolveRowLabel(partition: DocPartition, rowValues: Record<string, string>): string {
  const firstTextColumn = partition.columns.find((column) => column.type === "text");
  if (!firstTextColumn) return FALLBACK_ROW_LABEL;
  const value = rowValues[firstTextColumn.key];
  return value && value.trim().length > 0 ? value : FALLBACK_ROW_LABEL;
}

function resolveRowSeverity(partition: DocPartition, row: DocRow, warnDays: number): "expired" | "warning" | null {
  const dateColumns = partition.columns.filter((column) => column.type === "date");
  let worst: "expired" | "warning" | null = null;

  for (const column of dateColumns) {
    const value = row.values[column.key] ?? "";
    const status =
      column.key === partition.ageColumn
        ? bucketVehicleAgeStatus(value, row.ignoreAge)
        : bucketExpiryStatus(value, warnDays);

    if (status === "expired") return "expired";
    if (status === "warning") worst = "warning";
  }

  return worst;
}

export function DocumentsTable({ partition, warnDays, editable, isAdmin }: DocumentsTableProps) {
  const hasAgeColumn = partition.ageColumn !== null;
  const allColumnKeys = partition.columns.map((column) => column.key);
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<string[]>(
    `${DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX}:${partition.id}`,
    allColumnKeys,
  );
  const visibleColumns = partition.columns.filter((column) => visibleColumnKeys.includes(column.key));

  return (
    <div className="border border-border bg-card">
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
        />
      )}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {visibleColumns.map((column) => (
                <TableHead
                  key={column.id}
                  className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{column.label}</span>
                    {isAdmin && <DeleteDocColumnButton columnId={column.id} columnLabel={column.label} />}
                  </div>
                </TableHead>
              ))}
              {hasAgeColumn && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  {IGNORE_AGE_COLUMN_LABEL}
                </TableHead>
              )}
              {isAdmin && (
                <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {partition.rows.map((row) => {
              const severity = resolveRowSeverity(partition, row, warnDays);
              const firstTextColumn = partition.columns.find((column) => column.type === "text");
              return (
                <TableRow
                  key={row.id}
                  className={cn(
                    "border-b-border hover:bg-white/3",
                    severity === "expired" && "shadow-[inset_3px_0_0_var(--destructive)]",
                    severity === "warning" && "shadow-[inset_3px_0_0_var(--warning)]",
                  )}
                >
                  {visibleColumns.map((column) => (
                    <TableCell key={column.id}>
                      <DocumentCell
                        row={row}
                        column={column}
                        isAgeColumn={column.key === partition.ageColumn}
                        warnDays={warnDays}
                        editable={editable}
                        rowLabel={resolveRowLabel(partition, row.values)}
                      />
                      {hasAgeColumn && column === firstTextColumn && (
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatVehicleAge(row.values[partition.ageColumn ?? ""] ?? "")}
                        </div>
                      )}
                    </TableCell>
                  ))}
                  {hasAgeColumn && (
                    <TableCell>
                      <IgnoreAgeCell row={row} editable={editable} />
                    </TableCell>
                  )}
                  {isAdmin && (
                    <TableCell>
                      <DeleteDocRowButton rowId={row.id} rowLabel={resolveRowLabel(partition, row.values)} />
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
