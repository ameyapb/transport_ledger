import { describe, expect, it } from "vitest";
import { computeBillAmount, computeShortAmount, computeTollShort } from "./bill-amount";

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

describe("computeTollShort", () => {
  it("subtracts cash toll received from cash toll applicable", () => {
    expect(computeTollShort(100, 60)).toBe(40);
  });

  it("treats null inputs as zero", () => {
    expect(computeTollShort(null, 60)).toBe(-60);
    expect(computeTollShort(100, null)).toBe(100);
    expect(computeTollShort(null, null)).toBe(0);
  });

  it("returns a negative result when received exceeds applicable", () => {
    expect(computeTollShort(50, 80)).toBe(-30);
  });
});
