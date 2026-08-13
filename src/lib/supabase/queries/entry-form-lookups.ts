import type { EntryFormLookups } from "@/components/entries/entry-form-dialog";
import {
  getTollEligibleLocations,
  getTollEligibleTenders,
  getProducts,
  getLoadingPartyNames,
  getDrivers,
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
    drivers,
    enteredBySuggestions,
    vehicleNoSuggestions,
    lrNoSuggestions,
    loadedFromSuggestions,
    loadedToSuggestions,
    lastEnteredBy,
  ] = await Promise.all([
    getTollEligibleLocations(),
    getTollEligibleTenders(),
    getProducts(),
    getLoadingPartyNames(),
    getDrivers(),
    getDistinctFieldValues("entered_by"),
    getDistinctFieldValues("vehicle_no"),
    getDistinctFieldValues("lr_no"),
    getDistinctFieldValues("loaded_from"),
    getDistinctFieldValues("loaded_to"),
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
      driverNameSuggestions: drivers,
      loadedFromSuggestions,
      loadedToSuggestions,
      knownVehicles: vehicleNoSuggestions,
      knownDrivers: drivers,
    },
    lastEnteredBy,
  };
}
