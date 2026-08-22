import { describe, expect, it } from "vitest";
import { amountInWords } from "./amount-in-words";

describe("amountInWords", () => {
  it("renders zero", () => {
    expect(amountInWords(0)).toBe("ZERO RUPEES ONLY");
  });

  it("renders a sub-100 amount with paise", () => {
    expect(amountInWords(45.5)).toBe("FORTY FIVE RUPEES AND FIFTY PAISE ONLY");
  });

  it("renders a whole-rupee amount with no paise suffix", () => {
    expect(amountInWords(100)).toBe("ONE HUNDRED RUPEES ONLY");
  });

  it("renders exactly at the lakh boundary", () => {
    expect(amountInWords(100000)).toBe("ONE LAKH RUPEES ONLY");
  });

  it("renders exactly at the crore boundary", () => {
    expect(amountInWords(10000000)).toBe("ONE CRORE RUPEES ONLY");
  });

  it("renders a mixed lakh+thousand+hundred+ones amount", () => {
    expect(amountInWords(1234567)).toBe(
      "TWELVE LAKH THIRTY FOUR THOUSAND FIVE HUNDRED SIXTY SEVEN RUPEES ONLY",
    );
  });

  it("carries 100 paise into an extra rupee instead of rendering ONE HUNDRED PAISE (bug fix 1)", () => {
    expect(amountInWords(99.999)).toBe("ONE HUNDRED RUPEES ONLY");
  });

  it("carries 99.995 rounding up to the next paise boundary without overflowing to 100 paise", () => {
    expect(amountInWords(1.995)).toBe("TWO RUPEES ONLY");
  });

  it("renders a negative amount with explicit MINUS wording (bug fix 2)", () => {
    expect(amountInWords(-500)).toBe("MINUS FIVE HUNDRED RUPEES ONLY");
  });

  it("renders a negative amount with paise and MINUS wording", () => {
    expect(amountInWords(-45.5)).toBe("MINUS FORTY FIVE RUPEES AND FIFTY PAISE ONLY");
  });
});
