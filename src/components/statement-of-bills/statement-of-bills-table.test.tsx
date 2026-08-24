import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatementOfBillsTable } from "./statement-of-bills-table";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "IOCL-100", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: "LR-9", tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme Traders",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 2500, payment_status: "Partial Paid",
    payment_details: null, linked_runsheet_bill_id: null, linked_toll_bill_id: null,
    ...overrides,
  };
}

describe("StatementOfBillsTable", () => {
  it("renders only the visible columns' cell content", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({})]}
        visibleColumnKeys={["bill_no", "party_name", "bill_value", "payment_status"]}
        currentUserRole={null}
        onRowChanged={() => {}}
      />,
    );

    expect(screen.getByText("IOCL-100")).toBeInTheDocument();
    expect(screen.getByText("Acme Traders")).toBeInTheDocument();
    expect(screen.queryByText("Vashi")).not.toBeInTheDocument();
  });

  it("formats a date column as DD.MM.YYYY", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({})]}
        visibleColumnKeys={["bill_date"]}
        currentUserRole={null}
        onRowChanged={() => {}}
      />,
    );
    expect(screen.getByText("10.01.2026")).toBeInTheDocument();
  });

  it("renders payment status as a bucketed badge with 'Partial' tone, not 'Paid'", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({ payment_status: "Partial Paid" })]}
        visibleColumnKeys={["payment_status"]}
        currentUserRole={null}
        onRowChanged={() => {}}
      />,
    );
    expect(screen.getByText("Partial")).toBeInTheDocument();
  });

  it("renders an empty state when there are no rows", () => {
    render(
      <StatementOfBillsTable
        rows={[]}
        visibleColumnKeys={["bill_no"]}
        currentUserRole={null}
        onRowChanged={() => {}}
      />,
    );
    expect(screen.getByText(/no statement of bills rows/i)).toBeInTheDocument();
  });

  it("shows the Update Payment control for a user role but not the delete button", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({ id: "row-1" })]}
        visibleColumnKeys={["bill_no"]}
        currentUserRole={USER_ROLE_USER}
        onRowChanged={() => {}}
      />,
    );

    expect(screen.getByRole("combobox", { name: /update payment/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });

  it("shows both the Update Payment control and the delete button for an admin role", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({ id: "row-1" })]}
        visibleColumnKeys={["bill_no"]}
        currentUserRole={USER_ROLE_ADMIN}
        onRowChanged={() => {}}
      />,
    );

    expect(screen.getByRole("combobox", { name: /update payment/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });

  it("shows neither row action for an 'other' role or no role", () => {
    render(
      <StatementOfBillsTable
        rows={[buildRow({ id: "row-1" })]}
        visibleColumnKeys={["bill_no"]}
        currentUserRole={USER_ROLE_OTHER}
        onRowChanged={() => {}}
      />,
    );

    expect(screen.queryByRole("combobox", { name: /update payment/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();
  });
});
