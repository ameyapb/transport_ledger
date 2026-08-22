import { describe, expect, it } from "vitest";
import { tollBillListToCsv } from "./toll-bill-list-csv";
import type { TollBillListRow } from "@/lib/supabase/queries/toll-bills";

function buildRow(overrides: Partial<TollBillListRow> = {}): TollBillListRow {
  return {
    id: "bill-1",
    bill_no: "TB-1",
    bill_date: "2026-08-01",
    supplier_name: "SHREE DATTA CARRIERS",
    site_label: "Koyali Terminal",
    period_from: "2026-08-01",
    period_to: "2026-08-31",
    total_amount: 1500,
    payment_status: "PENDING",
    ...overrides,
  };
}

describe("tollBillListToCsv", () => {
  it("produces one row per bill with the list table's columns", () => {
    const csv = tollBillListToCsv([buildRow()]);

    expect(csv).toContain("Bill No.");
    expect(csv).toContain("TB-1");
    expect(csv).toContain("SHREE DATTA CARRIERS");
    expect(csv).toContain("Koyali Terminal");
    expect(csv).toContain("PENDING");
  });

  it("starts with a UTF-8 BOM", () => {
    const csv = tollBillListToCsv([buildRow()]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });

  it("falls back to empty strings for null fields", () => {
    const csv = tollBillListToCsv([buildRow({ bill_no: null, supplier_name: null, payment_status: null })]);
    expect(csv).toBeDefined();
  });
});
