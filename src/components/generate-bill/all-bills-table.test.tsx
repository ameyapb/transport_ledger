import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { AllBillsTable } from "./all-bills-table";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";
import type { AllBillsRow } from "@/lib/supabase/queries/all-bills";

vi.mock("@/lib/actions/update-runsheet-bill-payment", () => ({ updateRunsheetBillPayment: vi.fn() }));
vi.mock("@/lib/actions/update-toll-bill-payment", () => ({ updateTollBillPayment: vi.fn() }));
vi.mock("@/lib/actions/delete-runsheet-bill", () => ({ deleteRunsheetBill: vi.fn() }));
vi.mock("@/lib/actions/delete-toll-bill", () => ({ deleteTollBill: vi.fn() }));

const rows: AllBillsRow[] = [
  {
    id: "r1",
    billType: "runsheet",
    billLabel: "IOCL-1",
    billDate: "2026-08-01",
    supplierName: "ACME",
    siteLabel: "Koyali Terminal",
    totalAmount: 1000,
    paymentStatus: "PAYMENT PENDING",
    lineItems: [{ id: "li1", description: "Transport", amount: 1000 }],
  },
];

describe("AllBillsTable", () => {
  it("renders the empty state when there are no rows", () => {
    render(<AllBillsTable rows={[]} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByText("No bills yet.")).toBeInTheDocument();
  });

  it("renders a row with its type label and hides line items until expanded", () => {
    render(<AllBillsTable rows={rows} currentUserRole={USER_ROLE_ADMIN} onRowChanged={vi.fn()} />);
    expect(screen.getByText("Runsheet")).toBeInTheDocument();
    expect(screen.queryByText("Transport")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show line items" }));
    expect(screen.getByText("Transport")).toBeInTheDocument();
  });

  it("hides Update Payment and Delete controls for the other role", () => {
    render(<AllBillsTable rows={rows} currentUserRole={USER_ROLE_OTHER} onRowChanged={vi.fn()} />);
    expect(screen.queryByLabelText("Update Payment")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Delete/)).not.toBeInTheDocument();
  });
});
