import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth/get-current-profile";
import { SHIPMENTS_TABLE } from "@/lib/constants/shipment";
import {
  getTollEligibleLocations,
  getTollEligibleTenders,
  getProducts,
  getLoadingPartyNames,
} from "@/lib/supabase/queries/config-lists";
import {
  getDistinctFieldValues,
  getLastEnteredBy,
} from "@/lib/supabase/queries/shipment-lookups";
import { EntriesPageClient } from "./entries-page-client";

export default async function EntriesPage() {
  const supabase = await createSupabaseServerClient();
  const { data: shipments } = await supabase
    .from(SHIPMENTS_TABLE)
    .select("*")
    .is("deleted_at", null)
    .order("date_of_loading", { ascending: false });

  const [
    eligibleLocations,
    eligibleTenders,
    products,
    loadingPartyNames,
    enteredBySuggestions,
    vehicleNoSuggestions,
    lrNoSuggestions,
    driverNameSuggestions,
    loadedFromSuggestions,
    loadedToSuggestions,
    loadingRefinerySuggestions,
    lastEnteredBy,
    currentProfile,
  ] = await Promise.all([
    getTollEligibleLocations(),
    getTollEligibleTenders(),
    getProducts(),
    getLoadingPartyNames(),
    getDistinctFieldValues("entered_by"),
    getDistinctFieldValues("vehicle_no"),
    getDistinctFieldValues("lr_no"),
    getDistinctFieldValues("driver_name"),
    getDistinctFieldValues("loaded_from"),
    getDistinctFieldValues("loaded_to"),
    getDistinctFieldValues("loading_refinery"),
    getLastEnteredBy(),
    getCurrentProfile(),
  ]);

  return (
    <EntriesPageClient
      initialShipments={shipments ?? []}
      lookups={{
        eligibleLocations,
        eligibleTenders,
        products,
        loadingPartyNames,
        enteredBySuggestions,
        vehicleNoSuggestions,
        lrNoSuggestions,
        driverNameSuggestions,
        loadedFromSuggestions,
        loadedToSuggestions,
        loadingRefinerySuggestions,
        knownVehicles: vehicleNoSuggestions,
        knownDrivers: driverNameSuggestions,
      }}
      lastEnteredBy={lastEnteredBy}
      currentUserRole={currentProfile?.role ?? null}
    />
  );
}
