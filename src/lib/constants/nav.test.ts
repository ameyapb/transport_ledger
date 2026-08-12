import { describe, expect, it } from "vitest";
import { NAV_ITEMS, SETTINGS_NAV_ITEM, getPageTitle } from "./nav";

describe("getPageTitle", () => {
  it("returns the label for every NAV_ITEMS route", () => {
    for (const item of NAV_ITEMS) {
      expect(getPageTitle(item.href)).toBe(item.label);
    }
  });

  it("returns the Settings label for the settings route", () => {
    expect(getPageTitle(SETTINGS_NAV_ITEM.href)).toBe(SETTINGS_NAV_ITEM.label);
  });

  it("returns undefined for an unknown route", () => {
    expect(getPageTitle("/not-a-real-page")).toBeUndefined();
  });
});
