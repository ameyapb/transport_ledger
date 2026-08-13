import { describe, expect, it } from "vitest";
import {
  checkMinimumIdentification,
  isDuplicateLrNo,
  isDuplicateShipmentNo,
  isLicenseMissing,
  isNewDriver,
  isNewVehicle,
} from "./entry-validation";

describe("checkMinimumIdentification", () => {
  it("passes when at least one of vehicleNo/shipmentNo/lrNo is non-blank after trimming", () => {
    expect(checkMinimumIdentification("MH01AB1234", "", "")).toBe(true);
  });

  it("fails when all three are empty", () => {
    expect(checkMinimumIdentification("", "", "")).toBe(false);
  });

  it("fails when all three are whitespace-only (fixes POC's untrimmed check)", () => {
    expect(checkMinimumIdentification(" ", "  ", "")).toBe(false);
  });
});

describe("isNewVehicle", () => {
  it("is true when the vehicle number isn't in the known list", () => {
    expect(isNewVehicle("MH01ZZ9999", ["MH01AB1234"])).toBe(true);
  });

  it("is false (case-insensitive) when already known", () => {
    expect(isNewVehicle("mh01ab1234", ["MH01AB1234"])).toBe(false);
  });
});

describe("isNewDriver", () => {
  it("is true when the driver isn't in the known list", () => {
    expect(isNewDriver("New Driver", ["Existing Driver"])).toBe(true);
  });

  it("is false (case-insensitive) when already known", () => {
    expect(isNewDriver("existing driver", ["Existing Driver"])).toBe(false);
  });
});

describe("isDuplicateShipmentNo", () => {
  const activeShipments = [
    { id: "1", shipment_no: "SHP-1" },
    { id: "2", shipment_no: "SHP-2" },
  ];

  it("is true (case-insensitive, trimmed) when another active shipment already has this number", () => {
    expect(isDuplicateShipmentNo(" shp-1 ", activeShipments)).toBe(true);
  });

  it("is false when no active shipment has this number", () => {
    expect(isDuplicateShipmentNo("SHP-3", activeShipments)).toBe(false);
  });

  it("is false for a blank shipment number", () => {
    expect(isDuplicateShipmentNo("   ", activeShipments)).toBe(false);
  });

  it("excludes the record's own id, so editing a shipment without changing its number isn't flagged", () => {
    expect(isDuplicateShipmentNo("SHP-1", activeShipments, "1")).toBe(false);
  });
});

describe("isDuplicateLrNo", () => {
  const activeShipments = [
    { id: "1", lr_no: "LR-1" },
    { id: "2", lr_no: "LR-2" },
  ];

  it("is true (case-insensitive, trimmed) when another active shipment already has this LR No.", () => {
    expect(isDuplicateLrNo(" lr-1 ", activeShipments)).toBe(true);
  });

  it("is false when no active shipment has this LR No.", () => {
    expect(isDuplicateLrNo("LR-3", activeShipments)).toBe(false);
  });

  it("is false for a blank LR No.", () => {
    expect(isDuplicateLrNo("   ", activeShipments)).toBe(false);
  });

  it("excludes the record's own id, so editing a shipment without changing its LR No. isn't flagged", () => {
    expect(isDuplicateLrNo("LR-1", activeShipments, "1")).toBe(false);
  });
});

describe("isLicenseMissing", () => {
  it("is true for blank/whitespace-only license", () => {
    expect(isLicenseMissing("")).toBe(true);
    expect(isLicenseMissing("   ")).toBe(true);
  });

  it("is false when a license number is present", () => {
    expect(isLicenseMissing("DL-1234")).toBe(false);
  });
});
