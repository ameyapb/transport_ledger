import { computeDashboardStats } from "@/lib/dashboard/compute-dashboard-stats";
import { computeShipmentsPerDay } from "@/lib/dashboard/compute-shipments-per-day";
import { sliceRecentEntries } from "@/lib/dashboard/slice-recent-entries";
import { DashboardStatTiles } from "@/components/dashboard/dashboard-stat-tiles";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { getEntryFormLookups } from "@/lib/supabase/queries/entry-form-lookups";
import { getActiveShipmentsForDashboard } from "./get-active-shipments-for-dashboard";
import { DashboardPageClient } from "./dashboard-page-client";

export default async function DashboardPage() {
  const [shipments, { lookups, lastEnteredBy }, currentProfile] = await Promise.all([
    getActiveShipmentsForDashboard(),
    getEntryFormLookups(),
    getCurrentProfile(),
  ]);

  const stats = computeDashboardStats(shipments);
  const shipmentsPerDay = computeShipmentsPerDay(shipments);
  const recentShipments = sliceRecentEntries(shipments);

  return (
    <div className="p-8">
      <h1 className="mb-6 text-xl font-semibold">Dashboard</h1>
      <DashboardStatTiles stats={stats} series={shipmentsPerDay} />
      <div className="mt-8">
        <h2 className="mb-4 text-lg font-semibold">Recent Entries</h2>
        <DashboardPageClient
          recentShipments={recentShipments}
          lookups={lookups}
          lastEnteredBy={lastEnteredBy}
          currentUserRole={currentProfile?.role ?? null}
        />
      </div>
    </div>
  );
}
