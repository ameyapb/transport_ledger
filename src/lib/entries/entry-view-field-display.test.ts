import { describe, expect, it } from "vitest";
import {
  displayRtkmOrNotSet,
  displayTextOrNotSet,
  displayVehicleQntOrNotSet,
  formatVehicleQnt,
  NOT_SET_LABEL,
} from "./entry-view-field-display";

describe("displayTextOrNotSet", () => {
  it("returns the trimmed value when non-empty", () => {
    expect(displayTextOrNotSet("  Pune  ")).toBe("Pune");
  });

  it("returns the not-set label for blank text", () => {
    expect(displayTextOrNotSet("   ")).toBe(NOT_SET_LABEL);
  });
});

describe("displayRtkmOrNotSet", () => {
  it("formats a positive rtkm with a km suffix", () => {
    expect(displayRtkmOrNotSet(150)).toBe("150 km");
  });

  it("returns the not-set label when rtkm is null or non-positive", () => {
    expect(displayRtkmOrNotSet(null)).toBe(NOT_SET_LABEL);
    expect(displayRtkmOrNotSet(0)).toBe(NOT_SET_LABEL);
  });
});

describe("formatVehicleQnt", () => {
  it("formats quantity with its unit", () => {
    expect(formatVehicleQnt(24, "KL")).toBe("24 KL");
  });

  it("returns an empty string when quantity is null", () => {
    expect(formatVehicleQnt(null, "KL")).toBe("");
  });

  it("omits the unit instead of printing the literal word null when unit is null", () => {
    expect(formatVehicleQnt(24, null)).toBe("24");
  });

  it("omits the unit instead of printing the literal word undefined when unit is undefined", () => {
    expect(formatVehicleQnt(24, undefined)).toBe("24");
  });

  it("omits the unit when unit is an empty string", () => {
    expect(formatVehicleQnt(24, "")).toBe("24");
  });
});

describe("displayVehicleQntOrNotSet", () => {
  it("formats quantity with its unit", () => {
    expect(displayVehicleQntOrNotSet(24, "KL")).toBe("24 KL");
  });

  it("returns the not-set label when quantity is null", () => {
    expect(displayVehicleQntOrNotSet(null, "KL")).toBe(NOT_SET_LABEL);
  });

  it("shows the quantity without the literal word null when unit is null", () => {
    expect(displayVehicleQntOrNotSet(24, null)).toBe("24");
  });
});
