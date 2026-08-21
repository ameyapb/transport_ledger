import { describe, expect, it } from "vitest";
import { formatDisplayDate } from "./format-date";

describe("formatDisplayDate", () => {
  it("formats an ISO date as DD.MM.YYYY", () => {
    expect(formatDisplayDate("2026-03-05")).toBe("05.03.2026");
  });

  it("returns an empty string for null", () => {
    expect(formatDisplayDate(null)).toBe("");
  });

  it("returns an empty string for an unparseable value", () => {
    expect(formatDisplayDate("not-a-date")).toBe("");
  });
});
