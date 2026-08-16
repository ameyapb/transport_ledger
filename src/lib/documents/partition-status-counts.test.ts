import { describe, expect, it } from "vitest";
import { computePartitionStatusCounts } from "./partition-status-counts";
import type { DocPartition } from "@/lib/supabase/queries/documents";

const WARN_DAYS = 30;

function buildPartition(overrides: Partial<DocPartition> = {}): DocPartition {
  return {
    id: "partition-1",
    name: "Vehicle Documents",
    sortOrder: 0,
    ageColumn: null,
    columns: [{ id: "col-1", key: "expiry", label: "Expiry", type: "date", sortOrder: 0 }],
    rows: [],
    ...overrides,
  };
}

describe("computePartitionStatusCounts", () => {
  it("counts expired, warning, and ok date cells across all rows", () => {
    const today = new Date();
    const expiredDate = new Date(today.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const warningDate = new Date(today.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const okDate = new Date(today.getTime() + 200 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const partition = buildPartition({
      rows: [
        { id: "row-1", values: { expiry: expiredDate }, ignoreAge: false },
        { id: "row-2", values: { expiry: warningDate }, ignoreAge: false },
        { id: "row-3", values: { expiry: okDate }, ignoreAge: false },
      ],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 1, warningCount: 1, okCount: 1 });
  });

  it("uses vehicle age bucketing for the designated age column instead of plain expiry", () => {
    const eightYearsAgo = new Date();
    eightYearsAgo.setFullYear(eightYearsAgo.getFullYear() - 9);
    const regDate = eightYearsAgo.toISOString().slice(0, 10);

    const partition = buildPartition({
      ageColumn: "regDate",
      columns: [{ id: "col-1", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 0 }],
      rows: [{ id: "row-1", values: { regDate }, ignoreAge: false }],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 1, warningCount: 0, okCount: 0 });
  });

  it("returns all zeros for a partition with no rows", () => {
    const result = computePartitionStatusCounts(buildPartition({ rows: [] }), WARN_DAYS);
    expect(result).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });

  it("ignores non-date columns", () => {
    const partition = buildPartition({
      columns: [{ id: "col-1", key: "name", label: "Name", type: "text", sortOrder: 0 }],
      rows: [{ id: "row-1", values: { name: "MH 12 AB 4521" }, ignoreAge: false }],
    });

    const result = computePartitionStatusCounts(partition, WARN_DAYS);

    expect(result).toEqual({ expiredCount: 0, warningCount: 0, okCount: 0 });
  });
});
