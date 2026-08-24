import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsExportDialog } from "./statement-of-bills-export-dialog";
import type { StatementOfBillRow } from "@/lib/supabase/queries/statement-of-bills";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function buildRow(overrides: Partial<StatementOfBillRow> = {}): StatementOfBillRow {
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

describe("StatementOfBillsExportDialog", () => {
  it("renders all five export format options when open", () => {
    render(
      <StatementOfBillsExportDialog
        open
        onOpenChange={() => {}}
        rows={[buildRow()]}
        visibleColumnKeys={["bill_no", "bill_value"]}
        filterCriteria={{ search: "", columnFilters: [] }}
        onPrint={() => {}}
      />,
    );

    expect(screen.getByText(/download \.xlsx/i)).toBeInTheDocument();
    expect(screen.getByText(/copy for sheets/i)).toBeInTheDocument();
    expect(screen.getByText(/download \.csv/i)).toBeInTheDocument();
    expect(screen.getByText(/download \.json/i)).toBeInTheDocument();
    expect(screen.getByText(/^print$/i)).toBeInTheDocument();
  });

  it("calls onPrint and closes the dialog when Print is clicked", async () => {
    const user = userEvent.setup();
    const onPrint = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <StatementOfBillsExportDialog
        open
        onOpenChange={onOpenChange}
        rows={[buildRow()]}
        visibleColumnKeys={["bill_no"]}
        filterCriteria={{ search: "", columnFilters: [] }}
        onPrint={onPrint}
      />,
    );

    await user.click(screen.getByText(/^print$/i));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onPrint).toHaveBeenCalled();
  });
});
