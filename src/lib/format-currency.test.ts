import { describe, expect, it } from "vitest";
import { formatCurrency } from "./format-currency";

describe("formatCurrency", () => {
  it("formats a whole rupee amount with the currency symbol and two decimal digits", () => {
    expect(formatCurrency(17400)).toBe("₹17,400.00");
  });

  it("preserves cents instead of rounding to the nearest rupee", () => {
    expect(formatCurrency(78.9)).toBe("₹78.90");
  });

  it("formats an amount with cents using two decimal digits", () => {
    expect(formatCurrency(12345.67)).toBe("₹12,345.67");
  });

  it("formats zero", () => {
    expect(formatCurrency(0)).toBe("₹0.00");
  });

  it("formats null as the same output as 0", () => {
    expect(formatCurrency(null)).toBe(formatCurrency(0));
  });
});
