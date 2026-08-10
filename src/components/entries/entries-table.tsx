"use client";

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
import { Button } from "@/components/ui/button";
import { bucketPaymentStatus, PAYMENT_STATUS_BADGE_VARIANT, PAYMENT_STATUS_LABEL } from "@/lib/constants/status";
import type { ShipmentRow } from "@/lib/actions/save-shipment";

const ROUTE_SEPARATOR = " → ";

type EntryRow = Pick<
  ShipmentRow,
  "id" | "vehicle_no" | "date_of_loading" | "loaded_from" | "loaded_to" | "bill_amount" | "payment_status" | "toll_status"
>;

type EntriesTableProps = {
  shipments: EntryRow[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
};

function StatusBadge({ status }: { status: string }) {
  const bucket = bucketPaymentStatus(status);
  return <Badge variant={PAYMENT_STATUS_BADGE_VARIANT[bucket]}>{PAYMENT_STATUS_LABEL[bucket]}</Badge>;
}

export function EntriesTable({ shipments, onRowClick, onDelete }: EntriesTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Vehicle No.</TableHead>
          <TableHead>Date of Loading</TableHead>
          <TableHead>Route</TableHead>
          <TableHead>Bill Amount</TableHead>
          <TableHead>Payment Status</TableHead>
          <TableHead>Toll Status</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shipments.map((shipment) => (
          <TableRow key={shipment.id} className="cursor-pointer" onClick={() => onRowClick(shipment.id)}>
            <TableCell>{shipment.vehicle_no}</TableCell>
            <TableCellMono>{shipment.date_of_loading}</TableCellMono>
            <TableCell>
              {shipment.loaded_from}
              {ROUTE_SEPARATOR}
              {shipment.loaded_to}
            </TableCell>
            <TableCellMono>{shipment.bill_amount}</TableCellMono>
            <TableCell>
              <StatusBadge status={shipment.payment_status} />
            </TableCell>
            <TableCell>
              <StatusBadge status={shipment.toll_status} />
            </TableCell>
            <TableCell>
              <Button
                variant="destructive"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete(shipment.id);
                }}
              >
                Delete
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
