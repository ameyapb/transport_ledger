import type { ShipmentRow } from "@/lib/actions/save-shipment";

export type ShipmentsPerDay = {
  date: string;
  count: number;
};

export function computeShipmentsPerDay(shipments: ShipmentRow[]): ShipmentsPerDay[] {
  const countsByDate = new Map<string, number>();

  for (const shipment of shipments) {
    const currentCount = countsByDate.get(shipment.date_of_loading) ?? 0;
    countsByDate.set(shipment.date_of_loading, currentCount + 1);
  }

  return Array.from(countsByDate, ([date, count]) => ({ date, count })).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}
