import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { bucketVehicleAgeStatus } from "./vehicle-age-status";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

describe("bucketVehicleAgeStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'none' for a blank regDate", () => {
    expect(bucketVehicleAgeStatus("", false)).toBe("none");
  });

  it("returns 'none' for an unparseable regDate", () => {
    expect(bucketVehicleAgeStatus("garbage", false)).toBe("none");
  });

  it("returns 'none' when ignoreAge is true, regardless of how old the vehicle is", () => {
    expect(bucketVehicleAgeStatus("2000-01-01", true)).toBe("none");
  });

  it("returns 'ok' for a vehicle well under 8 years old", () => {
    expect(bucketVehicleAgeStatus("2024-08-15", false)).toBe("ok");
  });

  it("returns 'warning' within 3 months of turning 8 years old", () => {
    // 2026-08-15 minus 7y9m = 2018-11-15
    expect(bucketVehicleAgeStatus("2018-11-15", false)).toBe("warning");
  });

  it("returns 'expired' at exactly 8 years old", () => {
    expect(bucketVehicleAgeStatus("2018-08-15", false)).toBe("expired");
  });

  it("returns 'expired' for a vehicle well over 8 years old", () => {
    expect(bucketVehicleAgeStatus("2010-01-01", false)).toBe("expired");
  });
});
