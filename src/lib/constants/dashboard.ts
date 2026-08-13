import { Truck, Receipt, CheckCircle2, AlertCircle, AlertTriangle, Landmark, type LucideIcon } from "lucide-react";
import type { DashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import type { StatTileTone } from "@/components/dashboard/stat-tile";

export type DashboardTileConfig = {
  key: keyof DashboardStats;
  label: string;
  tone: StatTileTone;
  icon: LucideIcon;
};

export const DASHBOARD_STAT_TILES: DashboardTileConfig[] = [
  { key: "totalShipments", label: "Total Shipments", tone: "default", icon: Truck },
  { key: "totalBilled", label: "Total Billed", tone: "default", icon: Receipt },
  { key: "received", label: "Received", tone: "default", icon: CheckCircle2 },
  { key: "balanceDue", label: "Balance Due", tone: "warning", icon: AlertCircle },
  { key: "totalShortage", label: "Total Shortage", tone: "warning", icon: AlertTriangle },
  { key: "tollPending", label: "Toll Pending", tone: "warning", icon: Landmark },
];
