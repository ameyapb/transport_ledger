import { describe, expect, it } from "vitest";
import { formatRunsheetBillPeriod } from "./format-runsheet-bill-period";

describe("formatRunsheetBillPeriod", () => {
  it("formats both dates joined by TO", () => {
    expect(formatRunsheetBillPeriod("2026-08-01", "2026-08-31")).toBe("01.08.2026 TO 31.08.2026");
  });

  it("returns an empty string when either date is missing", () => {
    expect(formatRunsheetBillPeriod(null, "2026-08-31")).toBe("");
    expect(formatRunsheetBillPeriod("2026-08-01", null)).toBe("");
    expect(formatRunsheetBillPeriod(null, null)).toBe("");
  });
});
