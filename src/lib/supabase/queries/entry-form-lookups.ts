import type { EntryFormLookups } from "@/components/entries/entry-form-dialog";
import { getProducts, getLoadingPartyNames, getDrivers } from "@/lib/supabase/queries/config-lists";
import { getDistinctFieldValues, getLastEnteredBy } from "@/lib/supabase/queries/shipment-lookups";

export type EntryFormLookupsResult = {
  lookups: EntryFormLookups;
  lastEnteredBy: string | null;
};

export async function getEntryFormLookups(): Promise<EntryFormLookupsResult> {
  const [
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
