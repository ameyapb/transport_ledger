import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { computeDocumentAlertCounts } from "./document-alert-counts";
import type { DocPartition } from "@/lib/supabase/queries/documents";

const REFERENCE_TODAY = new Date("2026-08-15T00:00:00.000Z");

function makePartition(overrides: Partial<DocPartition>): DocPartition {
  return {
    id: "partition-1",
    name: "Vehicles",
    sortOrder: 0,
    ageColumn: null,
    columns: [],
    rows: [],
    ...overrides,
  };
}

describe("computeDocumentAlertCounts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(REFERENCE_TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns zero counts for no partitions", () => {
    expect(computeDocumentAlertCounts([], 30)).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });

  it("returns zero counts when no date columns are expired or warning", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [{ id: "r1", values: { insurance_expiry: "2027-01-01" }, ignoreAge: false }],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0, okCount: 1 });
  });

  it("counts expired and warning across multiple partitions and non-age date columns", () => {
    const partitions = [
      makePartition({
        id: "p1",
        columns: [
          { id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 },
          { id: "c2", key: "puc_expiry", label: "PUC Expiry", type: "date", sortOrder: 1 },
        ],
        rows: [
          { id: "r1", values: { insurance_expiry: "2026-08-01", puc_expiry: "2026-08-20" }, ignoreAge: false },
        ],
      }),
      makePartition({
        id: "p2",
        columns: [{ id: "c3", key: "fitness_expiry", label: "Fitness Expiry", type: "date", sortOrder: 0 }],
        rows: [{ id: "r2", values: { fitness_expiry: "2026-08-14" }, ignoreAge: false }],
      }),
    ];

    // insurance_expiry 2026-08-01 -> expired; puc_expiry 2026-08-20 -> warning (5 days out, warnDays 30)
    // fitness_expiry 2026-08-14 -> expired
    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 2, warningCount: 1, okCount: 0 });
  });

  it("uses bucketVehicleAgeStatus for the ageColumn and skips it when ignoreAge is true", () => {
    const partitions = [
      makePartition({
        ageColumn: "registration_date",
        columns: [{ id: "c1", key: "registration_date", label: "Registration Date", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { registration_date: "2015-01-01" }, ignoreAge: false }, // > 8 years -> expired
          { id: "r2", values: { registration_date: "2015-01-01" }, ignoreAge: true }, // ignored -> none
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 1, warningCount: 0, okCount: 0 });
  });

  it("ignores non-date columns entirely", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "notes", label: "Notes", type: "text", sortOrder: 0 }],
        rows: [{ id: "r1", values: { notes: "2020-01-01" }, ignoreAge: false }],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });

  it("contributes nothing for an empty or invalid date value", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { insurance_expiry: "" }, ignoreAge: false },
          { id: "r2", values: { insurance_expiry: "not-a-date" }, ignoreAge: false },
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 30)).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });

  it("disables the warning bucket when warnDays is 0, still counting expired", () => {
    const partitions = [
      makePartition({
        columns: [{ id: "c1", key: "insurance_expiry", label: "Insurance Expiry", type: "date", sortOrder: 0 }],
        rows: [
          { id: "r1", values: { insurance_expiry: "2026-08-15" }, ignoreAge: false }, // today -> would be warning
          { id: "r2", values: { insurance_expiry: "2026-08-01" }, ignoreAge: false }, // expired
        ],
      }),
    ];

    expect(computeDocumentAlertCounts(partitions, 0)).toEqual({ expiredCount: 1, warningCount: 0, okCount: 1 });
  });
});
