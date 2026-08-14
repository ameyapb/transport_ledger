import type { ShipmentRow } from "@/lib/actions/save-shipment";
import { BILLING_STATUS, bucketBillingStatus } from "@/lib/constants/status";

export type DashboardStats = {
  totalShipments: number;
  totalBilled: number;
  received: number;
  balanceDue: number;
  totalShortage: number;
  tollPending: number;
};

function sumBy(shipments: ShipmentRow[], selector: (shipment: ShipmentRow) => number): number {
  return shipments.reduce((total, shipment) => total + selector(shipment), 0);
}

export function computeDashboardStats(shipments: ShipmentRow[]): DashboardStats {
  const totalBilled = sumBy(shipments, (shipment) => shipment.bill_amount);
  const received = sumBy(shipments, (shipment) => shipment.payment_recd ?? 0);
  const totalShortage = sumBy(shipments, (shipment) => shipment.short_amount);

  const tollPending = sumBy(shipments, (shipment) =>
    bucketBillingStatus(shipment.toll_payment_status) === BILLING_STATUS.PENDING
      ? (shipment.toll_amount ?? 0)
      : 0,
  );

  return {
    totalShipments: shipments.length,
    totalBilled,
    received,
    balanceDue: totalBilled - totalShortage - received,
    totalShortage,
    tollPending,
  };
}
