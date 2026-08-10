import { describe, expect, it } from "vitest";
import {
  checkMinimumIdentification,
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

describe("isLicenseMissing", () => {
  it("is true for blank/whitespace-only license", () => {
    expect(isLicenseMissing("")).toBe(true);
    expect(isLicenseMissing("   ")).toBe(true);
  });

  it("is false when a license number is present", () => {
    expect(isLicenseMissing("DL-1234")).toBe(false);
  });
});
