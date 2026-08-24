import { describe, expect, it } from "vitest";
import { buildStatementOfBillExportRows, filterStatementOfBillsForExport } from "./build-export-rows";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow> = {}): StatementOfBillRow {
  return {
    id: "row-1",
    pmt_status: null,
    bill_no: "IOCL-100",
    bill_date: "2026-01-10",
    loading_date: "2026-01-08",
    lr_runsheet_no: null,
    tanker_no: "MH-01-AB-1234",
    from_location: "Vashi",
    to_location: "Pune",
    product: "Diesel",
    party_name: "Acme Traders",
    loaded_qty: 100,
    unloaded_qty: 98,
    shortage_qty: 2,
    rate_rs: 50,
    bill_value: 5000,
    detention_charges: 0,
    advance: 0,
    advance_details: null,
    tds_amt: 0,
    shortage_amt: 100,
    commission_amt: 0,
    amount_diff: 0,
    amt_received: 0,
    payment_status: "Payment Pending",
    payment_details: null,
    linked_runsheet_bill_id: null,
    linked_toll_bill_id: null,
    ...overrides,
  };
}

describe("filterStatementOfBillsForExport", () => {
  it("filters by inclusive date range on the effective date", () => {
    const rows = [
      buildRow({ id: "1", loading_date: "2026-07-31" }),
      buildRow({ id: "2", loading_date: "2026-08-01" }),
      buildRow({ id: "3", loading_date: "2026-08-15" }),
      buildRow({ id: "4", loading_date: "2026-08-16" }),
    ];
    const filtered = filterStatementOfBillsForExport(rows, {
      search: "",
      columnFilters: [],
      dateFrom: "2026-08-01",
      dateTo: "2026-08-15",
    });
    expect(filtered.map((row) => row.id)).toEqual(["2", "3"]);
  });

  it("filters by exact tankerNo match", () => {
    const rows = [
      buildRow({ id: "1", tanker_no: "MH-01-AB-1234" }),
      buildRow({ id: "2", tanker_no: "MH-02-CD-5678" }),
    ];
    const filtered = filterStatementOfBillsForExport(rows, {
      search: "",
      columnFilters: [],
      tankerNo: "MH-02-CD-5678",
    });
    expect(filtered.map((row) => row.id)).toEqual(["2"]);
  });
});

describe("buildStatementOfBillExportRows", () => {
  it("only includes the selected columns as keys", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow()],
      ["bill_no", "bill_value"],
      { search: "", columnFilters: [] },
    );
    expect(Object.keys(rows[0])).toEqual(["bill_no", "bill_value"]);
  });

  it("formats money columns the same way the on-screen table does", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ bill_value: 5000 })],
      ["bill_value"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].bill_value).toBe("₹5,000.00");
  });

  it("formats the enum payment_status column via the bucketed label", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ payment_status: "Partial Paid" })],
      ["payment_status"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].payment_status).toBe("Partial");
  });

  it("leaves null text/number fields as an empty string", () => {
    const rows = buildStatementOfBillExportRows(
      [buildRow({ lr_runsheet_no: null })],
      ["lr_runsheet_no"],
      { search: "", columnFilters: [] },
    );
    expect(rows[0].lr_runsheet_no).toBe("");
  });
});
