import { describe, expect, it } from "vitest";
import { formatDisplayDate, formatDisplayDateTime } from "./format-date";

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

describe("formatDisplayDateTime", () => {
  it("formats an ISO datetime as DD.MM.YYYY HH:mm", () => {
    expect(formatDisplayDateTime("2026-03-05T14:30:00")).toBe("05.03.2026 14:30");
  });

  it("returns an empty string for null", () => {
    expect(formatDisplayDateTime(null)).toBe("");
  });

  it("returns an empty string for an unparseable value", () => {
    expect(formatDisplayDateTime("not-a-date")).toBe("");
  });
});
