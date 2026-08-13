import { computeDashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import { DashboardStatTiles } from "@/components/dashboard/dashboard-stat-tiles";
import { getActiveShipmentsForDashboard } from "./get-active-shipments-for-dashboard";

export default async function DashboardPage() {
  const shipments = await getActiveShipmentsForDashboard();
  const stats = computeDashboardStats(shipments);

  return (
    <div className="p-8">
      <h1 className="mb-6 text-xl font-semibold">Dashboard</h1>
      <DashboardStatTiles stats={stats} />
    </div>
  );
}
