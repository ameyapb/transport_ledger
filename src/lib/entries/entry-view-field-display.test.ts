import { describe, expect, it } from "vitest";
import {
  displayRtkmOrNotSet,
  displayTextOrNotSet,
  NOT_SET_LABEL,
} from "./entry-view-field-display";

describe("displayTextOrNotSet", () => {
  it("returns the trimmed value when non-empty", () => {
    expect(displayTextOrNotSet("  MH01AB1234  ")).toBe("MH01AB1234");
  });

  it("returns the Not set label when empty", () => {
    expect(displayTextOrNotSet("")).toBe(NOT_SET_LABEL);
  });

  it("returns the Not set label when whitespace-only", () => {
    expect(displayTextOrNotSet("   ")).toBe(NOT_SET_LABEL);
  });
});

describe("displayRtkmOrNotSet", () => {
  it("returns the formatted distance when rtkm is positive", () => {
    expect(displayRtkmOrNotSet(420)).toBe("420 km");
  });

  it("returns the Not set label when rtkm is zero", () => {
    expect(displayRtkmOrNotSet(0)).toBe(NOT_SET_LABEL);
  });

  it("returns the Not set label when rtkm is null", () => {
    expect(displayRtkmOrNotSet(null)).toBe(NOT_SET_LABEL);
  });
});
