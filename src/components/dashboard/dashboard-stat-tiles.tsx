import { DASHBOARD_STAT_TILES } from "@/lib/constants/dashboard";
import { formatCurrency } from "@/lib/format-currency";
import { StatTile } from "./stat-tile";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";

const NON_CURRENCY_STAT_KEYS: Array<keyof DashboardStats> = ["totalShipments"];

function formatTileValue(key: keyof DashboardStats, value: number): string {
  return NON_CURRENCY_STAT_KEYS.includes(key) ? String(value) : formatCurrency(value);
}

type DashboardStatTilesProps = {
  stats: DashboardStats;
};

export function DashboardStatTiles({ stats }: DashboardStatTilesProps) {
  return (
    <div className="grid grid-cols-1 divide-y divide-border-strong border border-border-strong sm:grid-cols-2 sm:divide-x xl:grid-cols-3">
      {DASHBOARD_STAT_TILES.map((tile) => (
        <StatTile
          key={tile.key}
          icon={tile.icon}
          label={tile.label}
          value={formatTileValue(tile.key, stats[tile.key])}
          tone={tile.tone}
        />
      ))}
    </div>
  );
}
