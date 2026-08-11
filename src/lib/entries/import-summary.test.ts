import { describe, expect, it } from "vitest";
import { buildImportSummary } from "./import-summary";

describe("buildImportSummary", () => {
  it("uses singular 'entry' for 1 and no duplicate clause when 0 skipped", () => {
    expect(buildImportSummary(1, 0)).toBe("Imported 1 entry");
  });

  it("uses plural 'entries' for counts other than 1", () => {
    expect(buildImportSummary(5, 0)).toBe("Imported 5 entries");
    expect(buildImportSummary(0, 0)).toBe("Imported 0 entries");
  });

  it("appends singular 'duplicate' clause with no trailing period", () => {
    expect(buildImportSummary(1, 1)).toBe("Imported 1 entry, skipped 1 duplicate");
  });

  it("appends plural 'duplicates' clause for counts other than 1", () => {
    expect(buildImportSummary(5, 2)).toBe("Imported 5 entries, skipped 2 duplicates");
  });
});
