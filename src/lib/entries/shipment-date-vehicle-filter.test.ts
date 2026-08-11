import { describe, expect, it } from "vitest";
import { matchesShipmentDateVehicleFilter } from "./shipment-date-vehicle-filter";

describe("matchesShipmentDateVehicleFilter", () => {
  it("returns true when no filters are set", () => {
    expect(
      matchesShipmentDateVehicleFilter({ date_of_loading: "2026-08-01", vehicle_no: "MH01AB1234" }, {}),
    ).toBe(true);
  });

  it("applies an inclusive date range on date_of_loading", () => {
    const shipment = { date_of_loading: "2026-08-01", vehicle_no: "MH01AB1234" };
    expect(
      matchesShipmentDateVehicleFilter(shipment, { dateFrom: "2026-08-01", dateTo: "2026-08-01" }),
    ).toBe(true);
    expect(matchesShipmentDateVehicleFilter(shipment, { dateFrom: "2026-08-02" })).toBe(false);
    expect(matchesShipmentDateVehicleFilter(shipment, { dateTo: "2026-07-31" })).toBe(false);
  });

  it("applies an exact vehicleNo match", () => {
    const shipment = { date_of_loading: "2026-08-01", vehicle_no: "MH01AB1234" };
    expect(matchesShipmentDateVehicleFilter(shipment, { vehicleNo: "MH01AB1234" })).toBe(true);
    expect(matchesShipmentDateVehicleFilter(shipment, { vehicleNo: "MH02CD5678" })).toBe(false);
  });
});
