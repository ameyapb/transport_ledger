import { describe, expect, it } from "vitest";
import { resolveRowSeverity } from "./row-severity";
import type { DocPartition, DocRow } from "@/lib/supabase/queries/documents";

const partition: DocPartition = {
  id: "p1",
  name: "DSC",
  sortOrder: 1,
  ageColumn: null,
  columns: [{ id: "c1", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }],
  rows: [],
};

function buildRow(values: Record<string, string>): DocRow {
  return { id: "r1", values, ignoreAge: false };
}

describe("resolveRowSeverity", () => {
  it("returns 'expired' when any date column is expired", () => {
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: "2020-01-01" }), 30)).toBe("expired");
  });

  it("returns 'warning' when no column is expired but one is within the warning window", () => {
    const soon = new Date();
    soon.setDate(soon.getDate() + 5);
    const isoSoon = soon.toISOString().slice(0, 10);
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: isoSoon }), 30)).toBe("warning");
  });

  it("returns null when all date columns are OK", () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 5);
    const isoFuture = future.toISOString().slice(0, 10);
    expect(resolveRowSeverity(partition, buildRow({ expiryDate: isoFuture }), 30)).toBeNull();
  });

  it("returns null when the row has no date value set", () => {
    expect(resolveRowSeverity(partition, buildRow({}), 30)).toBeNull();
  });
});
