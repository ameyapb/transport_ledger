import { describe, expect, it } from "vitest";
import { formatBillPeriod } from "./bill-period";

describe("formatBillPeriod", () => {
  it("formats both dates joined by TO", () => {
    expect(formatBillPeriod("2026-08-01", "2026-08-31")).toBe("01.08.2026 TO 31.08.2026");
  });

  it("returns an empty string when either date is missing", () => {
    expect(formatBillPeriod(null, "2026-08-31")).toBe("");
    expect(formatBillPeriod("2026-08-01", null)).toBe("");
    expect(formatBillPeriod(null, null)).toBe("");
  });
});
