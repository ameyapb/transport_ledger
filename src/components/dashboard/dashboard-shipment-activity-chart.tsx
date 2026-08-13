"use client";

import { Bar, BarChart, XAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatCurrency } from "@/lib/format-currency";
import type { ShipmentsPerDay } from "@/lib/dashboard/compute-shipments-per-day";

const CHART_HEIGHT_PX = 130;

const SHIPMENT_ACTIVITY_CHART_CONFIG = {
  count: {
    label: "Shipments",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

type DashboardShipmentActivityChartProps = {
  series: ShipmentsPerDay[];
  totalShipments: number;
  totalBilled: number;
  received: number;
};

function formatShortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function computeReceivedPercent(received: number, totalBilled: number): number {
  if (totalBilled === 0) return 0;
  return Math.round((received / totalBilled) * 100);
}

export function DashboardShipmentActivityChart({
  series,
  totalShipments,
  totalBilled,
  received,
}: DashboardShipmentActivityChartProps) {
  const receivedPercent = computeReceivedPercent(received, totalBilled);

  return (
    <div className="rounded-2xl bg-card p-7">
      <div className="mb-4">
        <h3 className="text-[17px] font-bold">Shipment Activity</h3>
        <p className="text-sm text-muted-foreground">Last {totalShipments} shipments</p>
      </div>

      <ChartContainer config={SHIPMENT_ACTIVITY_CHART_CONFIG} style={{ height: CHART_HEIGHT_PX }}>
        <BarChart data={series}>
          <XAxis
            dataKey="date"
            tickFormatter={formatShortDate}
            tickLine={false}
            axisLine={false}
            fontSize={11}
          />
          <ChartTooltip
            cursor={false}
            content={<ChartTooltipContent labelFormatter={(_, payload) => formatShortDate(payload[0]?.payload.date)} />}
          />
          <Bar dataKey="count" fill="var(--color-count)" radius={4} activeBar={{ fillOpacity: 0.8 }} />
        </BarChart>
      </ChartContainer>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-muted p-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Total Billed</p>
          <p className="text-lg font-bold">{formatCurrency(totalBilled)}</p>
          <p className="text-xs text-muted-foreground">across {totalShipments} shipments</p>
        </div>
        <div className="rounded-xl bg-muted p-4">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Received</p>
          <p className="text-lg font-bold">{formatCurrency(received)}</p>
          <p className="text-xs text-muted-foreground">{receivedPercent}% of billed</p>
        </div>
      </div>
    </div>
  );
}
