import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "IOCL-100", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: "LR-9", tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme Traders",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 2500, payment_status: "Partial Paid",
    payment_details: null, linked_bill_id: null, linked_bill_type: null,
    ...overrides,
  };
}

describe("StatementOfBillsTable", () => {
  it("renders only the visible columns' cell content", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({})]}
        visibleColumnKeys={["bill_no", "party_name", "bill_value", "payment_status"]}
      />,
    );

    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("Acme Traders")).toBeInTheDocument();
    expect(screen.queryByText("Vashi")).not.toBeInTheDocument();
  });

  it("formats a date column as DD.MM.YYYY", () => {
    render(<StatementOfBillsTable rows={[buildRow({})]} visibleColumnKeys={["bill_date"]} />);
    expect(screen.getByText("10.01.2026")).toBeInTheDocument();
  });

  it("renders payment status as a bucketed badge with 'Partial' tone, not 'Paid'", () => {
    render(<StatementOfBillsTable rows={[buildRow({ payment_status: "Partial Paid" })]} visibleColumnKeys={["payment_status"]} />);
    expect(screen.getByText("Partial")).toBeInTheDocument();
  });

  it("renders an empty state when there are no rows", () => {
    render(<StatementOfBillsTable rows={[]} visibleColumnKeys={["bill_no"]} />);
    expect(screen.getByText(/no statement of bills rows/i)).toBeInTheDocument();
  });
});
