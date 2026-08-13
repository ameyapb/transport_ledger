import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import type { StatTileTone } from "@/components/dashboard/stat-tile";

export type DashboardTileConfig = {
  key: keyof DashboardStats;
  label: string;
  tone: StatTileTone;
};

export const DASHBOARD_STAT_TILES: DashboardTileConfig[] = [
  { key: "totalShipments", label: "Total Shipments", tone: "default" },
  { key: "totalBilled", label: "Total Billed", tone: "default" },
  { key: "received", label: "Received", tone: "default" },
  { key: "balanceDue", label: "Balance Due", tone: "warning" },
  { key: "totalShortage", label: "Total Shortage", tone: "warning" },
  { key: "tollPending", label: "Toll Pending", tone: "warning" },
];
