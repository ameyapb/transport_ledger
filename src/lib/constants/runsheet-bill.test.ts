import { describe, expect, it } from "vitest";
import { buildRunsheetBillAutoDescription } from "./runsheet-bill";

describe("buildRunsheetBillAutoDescription", () => {
  it("preserves the double space before BILL and before the period, per spec quirk", () => {
    const result = buildRunsheetBillAutoDescription("Koyali Terminal", "01.08.2026 TO 31.08.2026");
    expect(result).toBe("Koyali Terminal Transport  BILL for the period of  01.08.2026 TO 31.08.2026");
  });
});
