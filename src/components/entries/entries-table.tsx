"use client";

import { Eye, Pencil, Trash2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableCellMono,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { bucketBillingStatus, BILLING_STATUS_BADGE_VARIANT, BILLING_STATUS_LABEL } from "@/lib/constants/status";
import { TABLE_ROW_DENSITY, TABLE_ROW_DENSITY_CELL_CLASSNAME, type TableRowDensity } from "@/lib/constants/table-density";
import { EXPORT_COLUMNS, type ExportColumnDefinition, type ExportColumnKey } from "@/lib/constants/export-columns";
import { cn } from "@/lib/utils";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ROUTE_SEPARATOR = " → ";
const ROUTE_PSEUDO_COLUMN_LABEL = "Route";
const ROUTE_FROM_COLUMN_KEY: ExportColumnKey = "loaded_from";
const ROUTE_TO_COLUMN_KEY: ExportColumnKey = "loaded_to";

const NUMERIC_COLUMN_KEYS: ExportColumnKey[] = [
  "sr_no",
  "vehicle_qnt",
  "rtkm",
  "rate",
  "bill_amount",
  "short_qty",
  "shortage_rate",
  "short_amount",
  "toll_amount",
  "cash_toll",
  "cash_toll_received",
  "toll_short",
  "payment_recd",
];

function isNumericColumn(key: ExportColumnKey): boolean {
  return NUMERIC_COLUMN_KEYS.includes(key);
}

type EntriesTableProps = {
  shipments: ShipmentRow[];
  visibleColumnKeys: ExportColumnKey[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
  onViewRow: (id: string) => void;
  rowDensity?: TableRowDensity;
  canEdit: boolean;
  canDelete: boolean;
  canView?: boolean;
};

type RenderColumn =
  | { kind: "field"; definition: ExportColumnDefinition }
  | { kind: "route" };

function buildRenderColumns(visibleColumnKeys: ExportColumnKey[]): RenderColumn[] {
  const columns: RenderColumn[] = [];

  for (let index = 0; index < visibleColumnKeys.length; index += 1) {
    const key = visibleColumnKeys[index];
    const nextKey = visibleColumnKeys[index + 1];

    if (key === ROUTE_FROM_COLUMN_KEY && nextKey === ROUTE_TO_COLUMN_KEY) {
      columns.push({ kind: "route" });
      index += 1;
      continue;
    }

    const definition = EXPORT_COLUMNS.find((column) => column.key === key);
    if (definition) columns.push({ kind: "field", definition });
  }

  return columns;
}

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

const ENUM_COLUMN_KEYS: ExportColumnKey[] = EXPORT_COLUMNS.filter((column) => column.filterType === "enum").map(
  (column) => column.key,
);

function isEnumColumn(key: ExportColumnKey): boolean {
  return ENUM_COLUMN_KEYS.includes(key);
}

function renderFieldCellContent(shipment: ShipmentRow, definition: ExportColumnDefinition, rowIndex: number) {
  if (definition.field === "sr_no") return rowIndex + 1;
  if (definition.key === "vehicle_qnt") return `${shipment.vehicle_qnt} ${shipment.vehicle_qnt_unit}`;
  if (isEnumColumn(definition.key)) return <StatusBadge status={String(shipment[definition.field])} />;
  return shipment[definition.field] as string | number;
}

export function EntriesTable({
  shipments,
  visibleColumnKeys,
  onRowClick,
  onDelete,
  onViewRow,
  rowDensity = TABLE_ROW_DENSITY.COMFORTABLE,
  canEdit,
  canDelete,
  canView = true,
}: EntriesTableProps) {
  const cellClassName = TABLE_ROW_DENSITY_CELL_CLASSNAME[rowDensity];
  const renderColumns = buildRenderColumns(visibleColumnKeys);

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225">
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              {renderColumns.map((column) => {
                const key = column.kind === "route" ? "route" : column.definition.key;
                const label = column.kind === "route" ? ROUTE_PSEUDO_COLUMN_LABEL : column.definition.label;
                const alignRight = column.kind === "field" && isNumericColumn(column.definition.key);

                return (
                  <TableHead
                    key={key}
                    className={cn(
                      "sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
                      alignRight && "text-right",
                    )}
                  >
                    {label}
                  </TableHead>
                );
              })}
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shipments.map((shipment, rowIndex) => (
              <TableRow
                key={shipment.id}
                className={cn(
                  "group border-b-border",
                  canEdit ? "cursor-pointer hover:bg-white/3" : "cursor-default",
                )}
                onClick={() => canEdit && onRowClick(shipment.id)}
              >
                {renderColumns.map((column) => {
                  if (column.kind === "route") {
                    return (
                      <TableCell key="route" className={cellClassName}>
                        {shipment.loaded_from}
                        <span className="mx-1.5 text-muted-foreground">{ROUTE_SEPARATOR.trim()}</span>
                        {shipment.loaded_to}
                      </TableCell>
                    );
                  }

                  const { definition } = column;
                  const alignRight = isNumericColumn(definition.key);
                  const content = renderFieldCellContent(shipment, definition, rowIndex);
                  const CellComponent = alignRight ? TableCellMono : TableCell;

                  return (
                    <CellComponent
                      key={definition.key}
                      className={cn(cellClassName, alignRight && "text-right")}
                    >
                      {content}
                    </CellComponent>
                  );
                })}
                <TableCell className={cn(cellClassName, "text-right")}>
                  {(canView || canEdit || canDelete) && (
                    <div className="flex justify-end gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                      {canView && (
                        <button
                          type="button"
                          aria-label="View"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onViewRow(shipment.id);
                          }}
                        >
                          <Eye className="size-3.5" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          aria-label="Edit"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-border-strong hover:bg-accent hover:text-foreground"
                          onClick={(event) => {
                            event.stopPropagation();
                            onRowClick(shipment.id);
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          aria-label="Delete"
                          className="flex size-7 items-center justify-center border border-transparent text-muted-foreground hover:border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(shipment.id);
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between border-t border-border px-4.5 py-2.5 text-xs text-muted-foreground">
        <span>
          Showing <span className="font-mono">{shipments.length === 0 ? 0 : 1}</span>
          {"–"}
          <span className="font-mono">{shipments.length}</span> of{" "}
          <span className="font-mono">{shipments.length}</span> entries
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled
            aria-label="Previous page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"‹"}
          </button>
          <span className="px-1 font-mono text-foreground">1 / 1</span>
          <button
            type="button"
            disabled
            aria-label="Next page"
            className="flex size-7 items-center justify-center border border-border-strong text-muted-foreground opacity-35"
          >
            {"›"}
          </button>
        </div>
      </div>
    </div>
  );
}
