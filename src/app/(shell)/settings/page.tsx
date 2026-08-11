import { getConfigListWithIds } from "@/lib/supabase/queries/config-lists";
import {
  LOADING_PARTY_NAMES_TABLE,
  PRODUCTS_TABLE,
  TOLL_ELIGIBLE_LOCATIONS_TABLE,
  TOLL_ELIGIBLE_TENDERS_TABLE,
} from "@/lib/constants/shipment";
import { SettingsPageClient } from "@/components/settings/settings-page-client";

export default async function SettingsPage() {
  const [tollEligibleLocations, tollEligibleTenders, products, loadingPartyNames] = await Promise.all([
    getConfigListWithIds(TOLL_ELIGIBLE_LOCATIONS_TABLE),
    getConfigListWithIds(TOLL_ELIGIBLE_TENDERS_TABLE),
    getConfigListWithIds(PRODUCTS_TABLE),
    getConfigListWithIds(LOADING_PARTY_NAMES_TABLE),
  ]);

  return (
    <div className="flex flex-col gap-4 p-8">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <SettingsPageClient
        tollEligibleLocations={tollEligibleLocations}
        tollEligibleTenders={tollEligibleTenders}
        products={products}
        loadingPartyNames={loadingPartyNames}
      />
    </div>
  );
}
