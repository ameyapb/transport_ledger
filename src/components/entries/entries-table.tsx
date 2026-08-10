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

type EntryRow = Pick<ShipmentRow, "id" | "vehicle_no" | "date_of_loading" | "bill_amount" | "payment_status">;

type EntriesTableProps = {
  shipments: EntryRow[];
  onRowClick: (id: string) => void;
  onDelete: (id: string) => void;
};

export function EntriesTable({ shipments, onRowClick, onDelete }: EntriesTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Vehicle No.</TableHead>
          <TableHead>Date of Loading</TableHead>
          <TableHead>Bill Amount</TableHead>
          <TableHead>Payment Status</TableHead>
          <TableHead>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shipments.map((shipment) => {
          const bucket = bucketPaymentStatus(shipment.payment_status);
          return (
            <TableRow key={shipment.id} className="cursor-pointer" onClick={() => onRowClick(shipment.id)}>
              <TableCell>{shipment.vehicle_no}</TableCell>
              <TableCellMono>{shipment.date_of_loading}</TableCellMono>
              <TableCellMono>{shipment.bill_amount}</TableCellMono>
              <TableCell>
                <Badge variant={PAYMENT_STATUS_BADGE_VARIANT[bucket]}>{PAYMENT_STATUS_LABEL[bucket]}</Badge>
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
          );
        })}
      </TableBody>
    </Table>
  );
}
