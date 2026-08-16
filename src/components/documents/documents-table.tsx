"use client";

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DocumentCell } from "./document-cell";
import { IgnoreAgeCell } from "./ignore-age-cell";
import { DocumentsTableToolbar } from "./documents-table-toolbar";
import { DeleteDocRowButton } from "./delete-doc-row-button";
import type { DocPartition } from "@/lib/supabase/queries/documents";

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

export function DocumentsTable({ partition, warnDays, editable, isAdmin }: DocumentsTableProps) {
  const hasAgeColumn = partition.ageColumn !== null;

  return (
    <div className="border border-border bg-card">
      {editable && <DocumentsTableToolbar partitionId={partition.id} />}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {partition.columns.map((column) => (
                <TableHead
                  key={column.id}
                  className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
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
            {partition.rows.map((row) => (
              <TableRow key={row.id} className="border-b-border hover:bg-white/3">
                {partition.columns.map((column) => (
                  <TableCell key={column.id}>
                    <DocumentCell
                      row={row}
                      column={column}
                      isAgeColumn={column.key === partition.ageColumn}
                      warnDays={warnDays}
                      editable={editable}
                      rowLabel={resolveRowLabel(partition, row.values)}
                    />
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
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
