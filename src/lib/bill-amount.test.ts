import { describe, expect, it } from "vitest";
import { computeBillAmount, computeShortAmount } from "./bill-amount";

describe("computeBillAmount", () => {
  it("multiplies qty x rate x rtkm when rtkm is positive", () => {
    expect(computeBillAmount(10, 5, 2)).toBe(100);
  });

  it("falls back to qty x rate when rtkm is zero", () => {
    expect(computeBillAmount(10, 5, 0)).toBe(50);
  });

  it("falls back to qty x rate when rtkm is null", () => {
    expect(computeBillAmount(10, 5, null)).toBe(50);
  });

  it("treats null qty or rate as zero", () => {
    expect(computeBillAmount(null, 5, 2)).toBe(0);
    expect(computeBillAmount(10, null, 2)).toBe(0);
  });
});

describe("computeShortAmount", () => {
  it("multiplies short qty x shortage rate", () => {
    expect(computeShortAmount(3, 4)).toBe(12);
  });

  it("treats null inputs as zero", () => {
    expect(computeShortAmount(null, 4)).toBe(0);
    expect(computeShortAmount(3, null)).toBe(0);
  });
});
