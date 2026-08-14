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
import { cn } from "@/lib/utils";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ROUTE_SEPARATOR = " → ";

type EntryRow = Pick<
  ShipmentRow,
  | "id"
  | "vehicle_no"
  | "date_of_loading"
  | "loaded_from"
  | "loaded_to"
  | "vehicle_qnt"
  | "vehicle_qnt_unit"
  | "bill_amount"
  | "payment_status"
  | "toll_status"
>;

type EntriesTableProps = {
  shipments: EntryRow[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
  onViewRow: (id: string) => void;
  rowDensity?: TableRowDensity;
  canEdit: boolean;
  canDelete: boolean;
  canView?: boolean;
};

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketBillingStatus(status);
  return <Badge variant={BILLING_STATUS_BADGE_VARIANT[bucket]}>{BILLING_STATUS_LABEL[bucket]}</Badge>;
}

export function EntriesTable({
  shipments,
  onRowClick,
  onDelete,
  onViewRow,
  rowDensity = TABLE_ROW_DENSITY.COMFORTABLE,
  canEdit,
  canDelete,
  canView = true,
}: EntriesTableProps) {
  const cellClassName = TABLE_ROW_DENSITY_CELL_CLASSNAME[rowDensity];

  return (
    <div className="border border-border bg-card">
      <div className="overflow-x-auto">
        <Table className="min-w-225 table-fixed">
          <colgroup>
            <col className="w-[13%]" />
            <col className="w-[11%]" />
            <col className="w-[25%]" />
            <col className="w-[10%]" />
            <col className="w-[13%]" />
            <col className="w-[11%]" />
            <col className="w-[12%]" />
            <col className="w-[5%]" />
          </colgroup>
          <TableHeader>
            <TableRow className="border-b-border-strong hover:bg-transparent">
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Vehicle No.
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Date of Loading
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Route
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Vehicle Qty
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Bill Amount
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Payment Status
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Toll Status
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card py-2.75 text-right text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shipments.map((shipment) => (
              <TableRow
                key={shipment.id}
                className={cn(
                  "group border-b-border",
                  canEdit ? "cursor-pointer hover:bg-white/3" : "cursor-default",
                )}
                onClick={() => canEdit && onRowClick(shipment.id)}
              >
                <TableCell className={cn(cellClassName, "font-semibold")}>{shipment.vehicle_no}</TableCell>
                <TableCellMono className={cellClassName}>{shipment.date_of_loading}</TableCellMono>
                <TableCell className={cellClassName}>
                  {shipment.loaded_from}
                  <span className="mx-1.5 text-muted-foreground">{ROUTE_SEPARATOR.trim()}</span>
                  {shipment.loaded_to}
                </TableCell>
                <TableCellMono className={cn(cellClassName, "text-right")}>
                  {shipment.vehicle_qnt} {shipment.vehicle_qnt_unit}
                </TableCellMono>
                <TableCellMono
                  className={cn(
                    cellClassName,
                    "text-right",
                    shipment.bill_amount === 0 ? "font-normal text-muted-foreground" : "font-semibold",
                  )}
                >
                  {shipment.bill_amount}
                </TableCellMono>
                <TableCell className={cellClassName}>
                  <StatusBadge status={shipment.payment_status} />
                </TableCell>
                <TableCell className={cellClassName}>
                  <StatusBadge status={shipment.toll_status} />
                </TableCell>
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
