import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { RunsheetBillListTable } from "./runsheet-bill-list-table";
import type { RunsheetBillListRow } from "@/lib/supabase/queries/runsheet-bills";

const ROWS: RunsheetBillListRow[] = [
  {
    id: "bill-1",
    iocl_bill_number: "IOCL-1",
    bill_no: null,
    bill_date: "2026-08-01",
    supplier_name: "SHREE DATTA CARRIERS",
    site_label: "Koyali Terminal",
    period_from: "2026-08-01",
    period_to: "2026-08-31",
    total_amount: 1000,
    payment_status: null,
  },
];

describe("RunsheetBillListTable", () => {
  it("renders the empty state when there are no rows", () => {
    render(<RunsheetBillListTable rows={[]} />);
    expect(screen.getByText("No Runsheet Bills yet.")).toBeInTheDocument();
  });

  it("renders a row with formatted period, currency, and an Edit link to the 3A edit route", () => {
    render(<RunsheetBillListTable rows={ROWS} />);

    expect(screen.getByText("IOCL-1")).toBeInTheDocument();
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("01.08.2026 TO 31.08.2026")).toBeInTheDocument();
    expect(screen.getByText("₹1,000.00")).toBeInTheDocument();

    const editLink = screen.getByRole("link", { name: "Edit" });
    expect(editLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/edit");
  });
});
