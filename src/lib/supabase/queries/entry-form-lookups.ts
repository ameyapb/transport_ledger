import type { EntryFormLookups } from "@/components/entries/entry-form-dialog";
import {
  getTollEligibleLocations,
  getTollEligibleTenders,
  getProducts,
  getLoadingPartyNames,
} from "@/lib/supabase/queries/config-lists";
import { getDistinctFieldValues, getLastEnteredBy } from "@/lib/supabase/queries/shipment-lookups";

export type EntryFormLookupsResult = {
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
};

export async function getEntryFormLookups(): Promise<EntryFormLookupsResult> {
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
  ]);

  return {
    lookups: {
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
    },
    lastEnteredBy,
  };
}
