import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { bucketExpiryStatus } from "./expiry-status";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

describe("bucketExpiryStatus", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 'none' for a blank date", () => {
    expect(bucketExpiryStatus("", 30)).toBe("none");
  });

  it("returns 'none' for an unparseable date", () => {
    expect(bucketExpiryStatus("not-a-date", 30)).toBe("none");
  });

  it("returns 'expired' for a date strictly before today", () => {
    expect(bucketExpiryStatus("2026-08-14", 30)).toBe("expired");
  });

  it("returns 'warning' for today itself", () => {
    expect(bucketExpiryStatus("2026-08-15", 30)).toBe("warning");
  });

  it("returns 'warning' for exactly warnDays days out (inclusive)", () => {
    expect(bucketExpiryStatus("2026-09-14", 30)).toBe("warning");
  });

  it("returns 'ok' for one day beyond warnDays", () => {
    expect(bucketExpiryStatus("2026-09-15", 30)).toBe("ok");
  });

  it("never returns 'warning' when warnDays is 0, even for today", () => {
    expect(bucketExpiryStatus("2026-08-15", 0)).toBe("ok");
  });

  it("still returns 'expired' when warnDays is 0 and the date is in the past", () => {
    expect(bucketExpiryStatus("2026-08-14", 0)).toBe("expired");
  });
});
