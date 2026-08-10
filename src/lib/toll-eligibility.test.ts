import { describe, expect, it } from "vitest";
import { isTollApplicable } from "./toll-eligibility";

const LOCATIONS = ["IOCL TROMBAY", "IOCL SILVASSA", "IOCL SILVASA", "IOCL TALOJA", "IOCL MUMBAI"];
const TENDERS = [
  "BPCL SP2 SGC",
  "BPCL Mumbai ATF SDC",
  "BPCL SDC ATF Bina",
  "BPCL SSL ATF Bina",
  "BPCL SSL FO LDO Black Oil",
  "IOCL Trombay Tender",
];

describe("isTollApplicable", () => {
  it("is true when loadedFrom matches an eligible location, case/whitespace-insensitive", () => {
    expect(isTollApplicable("  iocl trombay  ", "", LOCATIONS, TENDERS)).toBe(true);
  });

  it("is true when loadingPartyName matches an eligible tender exactly (trimmed)", () => {
    expect(isTollApplicable("", " BPCL SP2 SGC ", LOCATIONS, TENDERS)).toBe(true);
  });

  it("is false when neither matches", () => {
    expect(isTollApplicable("Some Depot", "Some Party", LOCATIONS, TENDERS)).toBe(false);
  });

  it("handles both IOCL SILVASSA and IOCL SILVASA spellings", () => {
    expect(isTollApplicable("IOCL Silvasa", "", LOCATIONS, TENDERS)).toBe(true);
  });
});
