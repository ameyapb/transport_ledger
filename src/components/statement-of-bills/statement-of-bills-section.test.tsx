import { render, screen, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { StatementOfBillsSection } from "./statement-of-bills-section";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

function buildRow(overrides: Partial<StatementOfBillRow>): StatementOfBillRow {
  return {
    id: "row-1", pmt_status: null, bill_no: "IOCL-100", bill_date: "2026-01-10",
    loading_date: "2026-01-08", lr_runsheet_no: null, tanker_no: "MH-01-AB-1234",
    from_location: "Vashi", to_location: "Pune", product: "Diesel", party_name: "Acme Traders",
    loaded_qty: 100, unloaded_qty: 98, shortage_qty: 2, rate_rs: 50, bill_value: 5000,
    detention_charges: 0, advance: 0, advance_details: null, tds_amt: 0, shortage_amt: 100,
    commission_amt: 0, amount_diff: 0, amt_received: 0, payment_status: "Payment Pending",
    payment_details: null, linked_runsheet_bill_id: null, linked_toll_bill_id: null,
    ...overrides,
  };
}

describe("StatementOfBillsSection", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders rows from the table and filters them by search", () => {
    render(
      <StatementOfBillsSection
        rows={[
          buildRow({ id: "a", party_name: "Acme Traders" }),
          buildRow({ id: "b", party_name: "Beta Logistics" }),
        ]}
        currentUserRole={null}
      />,
    );

    const onScreenTable = within(screen.getAllByRole("table")[0]);
    expect(onScreenTable.getByText("Acme Traders")).toBeInTheDocument();
    expect(onScreenTable.getByText("Beta Logistics")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/search/i), { target: { value: "beta" } });

    expect(onScreenTable.queryByText("Acme Traders")).not.toBeInTheDocument();
    expect(onScreenTable.getByText("Beta Logistics")).toBeInTheDocument();
  });

  it("shows the Add Row button for admin and user roles, hides it for other", () => {
    const { rerender } = render(
      <StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_ADMIN} />,
    );
    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();

    rerender(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_OTHER} />);
    expect(screen.queryByRole("button", { name: /add row/i })).not.toBeInTheDocument();
  });

  it("opens the add row dialog when Add Row is clicked", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={USER_ROLE_ADMIN} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("opens the export dialog when Export is clicked", async () => {
    const user = userEvent.setup();
    render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={null} />);

    await user.click(screen.getByRole("button", { name: /export/i }));

    expect(screen.getByText(/export statement of bills/i)).toBeInTheDocument();
  });

  it("shows the Export button even when the current user has no role", () => {
    render(<StatementOfBillsSection rows={[buildRow({ id: "a" })]} currentUserRole={null} />);
    expect(screen.getByRole("button", { name: /export/i })).toBeInTheDocument();
  });

  it("passes currentUserRole and a refresh callback down to the table", () => {
    const onRowAdded = vi.fn();
    render(
      <StatementOfBillsSection
        rows={[buildRow({ id: "a" })]}
        currentUserRole={USER_ROLE_ADMIN}
        onRowAdded={onRowAdded}
      />,
    );

    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });
});
