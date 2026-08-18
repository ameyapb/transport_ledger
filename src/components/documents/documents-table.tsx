"use client";

import { useEffect, useRef, useState } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentCell } from "./document-cell";
import { IgnoreAgeCell } from "./ignore-age-cell";
import { DocumentsTableToolbar } from "./documents-table-toolbar";
import { DocumentsStatusFilterChips } from "./documents-status-filter-chips";
import { DeleteDocRowButton } from "./delete-doc-row-button";
import { formatVehicleAge } from "@/lib/documents/format-vehicle-age";
import { resolveRowSeverity } from "@/lib/documents/row-severity";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";
import { cn } from "@/lib/utils";
import { useLocalStorageState } from "@/lib/hooks/use-local-storage-state";
import { DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX } from "@/lib/constants/documents";
import { NEWLY_ADDED_DOC_ROW_CLASS_NAME, type DocStatusFilterValue } from "@/lib/constants/documents-ui";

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

function sortRowsWithNewlyAddedFirst(rows: DocRow[], newlyAddedRowIds: string[]): DocRow[] {
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  const newlyAddedRows = newlyAddedRowIds.map((id) => rowsById.get(id)).filter((row): row is DocRow => row !== undefined);
  const newlyAddedRowIdSet = new Set(newlyAddedRowIds);
  const remainingRows = rows.filter((row) => !newlyAddedRowIdSet.has(row.id));
  return [...newlyAddedRows, ...remainingRows];
}

function filterRowsBySeverity(
  rows: DocRow[],
  partition: DocPartition,
  warnDays: number,
  filter: DocStatusFilterValue,
): DocRow[] {
  if (filter === "all") return rows;
  return rows.filter((row) => {
    const severity = resolveRowSeverity(partition, row, warnDays);
    if (filter === "expired") return severity === "expired";
    if (filter === "warning") return severity === "warning";
    return severity === null;
  });
}

export function DocumentsTable({ partition, warnDays, editable, isAdmin }: DocumentsTableProps) {
  const hasAgeColumn = partition.ageColumn !== null;
  const allColumnKeys = partition.columns.map((column) => column.key);
  const [visibleColumnKeys, setVisibleColumnKeys] = useLocalStorageState<string[]>(
    `${DOC_VISIBLE_COLUMNS_STORAGE_KEY_PREFIX}:${partition.id}`,
    allColumnKeys,
  );
  const visibleColumns = partition.columns.filter((column) => visibleColumnKeys.includes(column.key));
  const [newlyAddedRowIds, setNewlyAddedRowIds] = useState<string[]>([]);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<DocStatusFilterValue>("all");
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const identityColumnKey = partition.columns.find((column) => column.type === "text")?.key;
  const severityCounts = partition.rows.reduce(
    (counts, row) => {
      const severity = resolveRowSeverity(partition, row, warnDays);
      if (severity === "expired") counts.expired += 1;
      else if (severity === "warning") counts.warning += 1;
      else counts.ok += 1;
      return counts;
    },
    { expired: 0, warning: 0, ok: 0 },
  );
  const filteredRows = filterRowsBySeverity(partition.rows, partition, warnDays, statusFilter);
  const orderedRows = sortRowsWithNewlyAddedFirst(filteredRows, newlyAddedRowIds);

  function handleRowAdded(rowId: string) {
    setNewlyAddedRowIds((currentIds) => [rowId, ...currentIds]);
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (tableContainerRef.current && !tableContainerRef.current.contains(event.target as Node)) {
        setEditingRowId(null);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setEditingRowId(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={tableContainerRef} className="border border-border bg-card">
      {editable && (
        <DocumentsTableToolbar
          partitionId={partition.id}
          columns={partition.columns}
          visibleColumnKeys={visibleColumnKeys}
          onVisibleColumnKeysChange={setVisibleColumnKeys}
          isAdmin={isAdmin}
          ageColumn={partition.ageColumn}
          warnDays={warnDays}
          onRowAdded={handleRowAdded}
        />
      )}
      <div className="border-b border-border bg-card px-4 py-2.5">
        <DocumentsStatusFilterChips counts={severityCounts} activeFilter={statusFilter} onFilterChange={setStatusFilter} />
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {visibleColumns.map((column) => (
                <TableHead
                  key={column.id}
                  className={cn(
                    "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                    column.key === identityColumnKey && "left-0 z-20",
                  )}
                >
                  {column.label}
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
            {orderedRows.map((row) => {
              const severity = resolveRowSeverity(partition, row, warnDays);
              const isNewlyAdded = newlyAddedRowIds.includes(row.id);
              const isRowEditing = editable && editingRowId === row.id;
              const firstTextColumn = partition.columns.find((column) => column.type === "text");
              return (
                <TableRow
                  key={row.id}
                  onClick={() => editable && setEditingRowId(row.id)}
                  className={cn(
                    "border-b-border hover:bg-white/3",
                    editable && "cursor-pointer",
                    severity === "expired" && "shadow-[inset_3px_0_0_var(--destructive)]",
                    severity === "warning" && "shadow-[inset_3px_0_0_var(--warning)]",
                    isNewlyAdded && NEWLY_ADDED_DOC_ROW_CLASS_NAME,
                  )}
                >
                  {visibleColumns.map((column) => (
                    <TableCell
                      key={column.id}
                      className={cn(column.key === identityColumnKey && "sticky left-0 z-10 bg-card")}
                    >
                      <DocumentCell
                        row={row}
                        column={column}
                        isAgeColumn={column.key === partition.ageColumn}
                        warnDays={warnDays}
                        editable={editable}
                        isRowEditing={isRowEditing}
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
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <IgnoreAgeCell row={row} editable={editable} isRowEditing={isRowEditing} />
                    </TableCell>
                  )}
                  {isAdmin && (
                    <TableCell onClick={(event) => event.stopPropagation()}>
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
