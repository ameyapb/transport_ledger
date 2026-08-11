import { describe, expect, it } from "vitest";
import { formatCurrency } from "./format-currency";

describe("formatCurrency", () => {
  it("formats a whole rupee amount with the currency symbol and no decimals", () => {
    expect(formatCurrency(17400)).toBe("₹17,400");
  });

  it("rounds fractional amounts to the nearest rupee", () => {
    expect(formatCurrency(78.9)).toBe("₹79");
  });

  it("formats zero", () => {
    expect(formatCurrency(0)).toBe("₹0");
  });
});
