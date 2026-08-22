import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RunsheetBillListTable } from "./runsheet-bill-list-table";
import { USER_ROLE_ADMIN } from "@/lib/constants/auth";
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
    render(<RunsheetBillListTable rows={[]} currentUserRole={null} onRowChanged={vi.fn()} />);
    expect(screen.getByText("No Runsheet Bills yet.")).toBeInTheDocument();
  });

  it("renders a row with formatted period, currency, and an Edit link to the 3A edit route", () => {
    render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);

    expect(screen.getByText("IOCL-1")).toBeInTheDocument();
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("01.08.2026 TO 31.08.2026")).toBeInTheDocument();
    expect(screen.getByText("₹1,000.00")).toBeInTheDocument();

    const editLink = screen.getByRole("link", { name: "Edit" });
    expect(editLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/edit");
  });

  it("shows the payment control for admin/user roles and hides it otherwise", () => {
    const { rerender } = render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    rerender(<RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("shows the delete button only for admin", () => {
    const { rerender } = render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /delete/i })).not.toBeInTheDocument();

    rerender(<RunsheetBillListTable rows={ROWS} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByRole("button", { name: /delete/i })).toBeInTheDocument();
  });

  it("renders a View/Print link to the print route", () => {
    render(<RunsheetBillListTable rows={ROWS} currentUserRole={null} onRowChanged={vi.fn()} />);

    const printLink = screen.getByRole("link", { name: "View / Print" });
    expect(printLink).toHaveAttribute("href", "/generate-bill/runsheet-bill/bill-1/print");
  });
});
