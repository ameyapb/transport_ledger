import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { formatVehicleAge } from "./format-vehicle-age";

describe("formatVehicleAge", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-16T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats a registration date into years and months old", () => {
    expect(formatVehicleAge("2015-03-14")).toBe("11 years, 5 months old");
  });

  it("formats a date less than a year old as months only", () => {
    expect(formatVehicleAge("2026-04-01")).toBe("4 months old");
  });

  it("formats a date exactly at a whole number of years with singular month/year forms", () => {
    expect(formatVehicleAge("2025-08-16")).toBe("1 year old");
  });

  it("returns null for an empty value", () => {
    expect(formatVehicleAge("")).toBeNull();
  });

  it("returns null for an unparseable value", () => {
    expect(formatVehicleAge("not-a-date")).toBeNull();
  });
});
