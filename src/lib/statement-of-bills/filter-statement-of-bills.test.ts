import { describe, expect, it } from "vitest";
import { filterStatementOfBills } from "./filter-statement-of-bills";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "B-1", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: null, tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 0, payment_status: "Payment Pending",
    payment_details: null, linked_runsheet_bill_id: null, linked_toll_bill_id: null,
    ...overrides,
  };
}

describe("filterStatementOfBills", () => {
  const rows = [
    buildRow({ id: "a", bill_no: "IOCL-100", party_name: "Acme Traders", tanker_no: "MH-01-AB-1234", payment_status: "Payment Pending" }),
    buildRow({ id: "b", bill_no: "IOCL-200", party_name: "Beta Logistics", tanker_no: "MH-02-CD-5678", payment_status: "Partial Paid" }),
    buildRow({ id: "c", bill_no: "IOCL-300", party_name: "Gamma Freight", tanker_no: "MH-01-AB-1234", payment_status: "Payment Received" }),
  ];

  it("matches search across bill no, party name, tanker no", () => {
    const result = filterStatementOfBills(rows, { search: "beta", columnFilters: [] });
    expect(result.map((r) => r.id)).toEqual(["b"]);
  });

  it("filters by tanker no", () => {
    const result = filterStatementOfBills(rows, { search: "", columnFilters: [], tankerNo: "MH-01-AB-1234" });
    expect(result.map((r) => r.id)).toEqual(["a", "c"]);
  });

  it("filters by payment status column filter using bucketed tone, not raw string", () => {
    const result = filterStatementOfBills(rows, {
      search: "",
      columnFilters: [{ columnKey: "payment_status", type: "enum", value: "partial" }],
    });
    expect(result.map((r) => r.id)).toEqual(["b"]);
  });

  it("date-range filters on loading_date, falling back to bill_date when loading_date is blank", () => {
    const withBlankLoadingDate = [
      buildRow({ id: "x", loading_date: null, bill_date: "2026-02-01" }),
      buildRow({ id: "y", loading_date: "2026-02-15", bill_date: "2026-01-01" }),
    ];
    const result = filterStatementOfBills(withBlankLoadingDate, {
      search: "",
      columnFilters: [],
      dateFrom: "2026-02-01",
      dateTo: "2026-02-28",
    });
    expect(result.map((r) => r.id)).toEqual(["x", "y"]);
  });
});
