import { DASHBOARD_STAT_TILES } from "@/lib/constants/dashboard";
import { formatCurrency } from "@/lib/format-currency";
import { StatTile } from "./stat-tile";
import { DashboardShipmentActivityChart } from "./dashboard-shipment-activity-chart";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import type { ShipmentsPerDay } from "@/lib/dashboard/compute-shipments-per-day";

const SIDE_TILE_KEYS: Array<keyof DashboardStats> = ["balanceDue", "totalShortage", "tollPending"];

type DashboardStatTilesProps = {
  stats: DashboardStats;
  series: ShipmentsPerDay[];
};

export function DashboardStatTiles({ stats, series }: DashboardStatTilesProps) {
  const sideTiles = DASHBOARD_STAT_TILES.filter((tile) => SIDE_TILE_KEYS.includes(tile.key));

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
      <DashboardShipmentActivityChart
        series={series}
        totalShipments={stats.totalShipments}
        totalBilled={stats.totalBilled}
        received={stats.received}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-1">
        {sideTiles.map((tile) => (
          <StatTile
            key={tile.key}
            icon={tile.icon}
            label={tile.label}
            value={formatCurrency(stats[tile.key])}
            tone={tile.tone}
          />
        ))}
      </div>
    </div>
  );
}
