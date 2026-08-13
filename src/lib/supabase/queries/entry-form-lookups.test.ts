import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/queries/config-lists", () => ({
  getTollEligibleLocations: vi.fn(async () => ["Loc A"]),
  getTollEligibleTenders: vi.fn(async () => ["Tender A"]),
  getProducts: vi.fn(async () => ["Diesel"]),
  getLoadingPartyNames: vi.fn(async () => ["Party A"]),
  getDrivers: vi.fn(async () => ["Driver A"]),
}));

vi.mock("@/lib/supabase/queries/shipment-lookups", () => ({
  getDistinctFieldValues: vi.fn(async (field: string) => [`${field}-value`]),
  getLastEnteredBy: vi.fn(async () => "Ravi"),
}));

describe("getEntryFormLookups", () => {
  it("assembles the full lookups bundle and lastEnteredBy", async () => {
    const { getEntryFormLookups } = await import("./entry-form-lookups");
    const result = await getEntryFormLookups();

    expect(result.lookups).toEqual({
      eligibleLocations: ["Loc A"],
      eligibleTenders: ["Tender A"],
      products: ["Diesel"],
      loadingPartyNames: ["Party A"],
      enteredBySuggestions: ["entered_by-value"],
      vehicleNoSuggestions: ["vehicle_no-value"],
      lrNoSuggestions: ["lr_no-value"],
      driverNameSuggestions: ["Driver A"],
      loadedFromSuggestions: ["loaded_from-value"],
      loadedToSuggestions: ["loaded_to-value"],
      knownVehicles: ["vehicle_no-value"],
      knownDrivers: ["Driver A"],
    });
    expect(result.lastEnteredBy).toBe("Ravi");
  });
});
