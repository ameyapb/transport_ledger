import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RunsheetBillPrintView } from "./runsheet-bill-print-view";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: "11037928",
  bill_no: "B-1",
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: "123 SUPPLIER ROAD",
  site_label: "Koyali Terminal",
  site_address: "KOYALI, GUJARAT",
  gstin_na: "NOT APPLICABLE",
  gstin_number: "27AAACI1681G1ZP",
  reverse_charge: "YES",
  place_of_supply: "Maharashtra",
  period_from: "2026-08-01",
  period_to: "2026-08-31",
  hsn_sac: "9965",
  line_items: [
    { id: "1", srNo: 1, description: "KOYALI TERMINAL TRANSPORT  BILL for the period of  01.08.2026 TO 31.08.2026", amount: 5000 },
    { id: "2", srNo: 2, description: "EXTRA CHARGE", amount: 1200 },
  ],
};

describe("RunsheetBillPrintView", () => {
  it("renders the bill/date block, supplier and IOCL blocks with correct GSTIN placement", () => {
    const { container } = render(<RunsheetBillPrintView record={RECORD} />);

    expect(container).toHaveTextContent("IOCL Bill No.: IOCL-100");
    expect(container).toHaveTextContent("Date: 01.08.2026");
    expect(screen.getByText("SHREE DATTA CARRIERS")).toBeInTheDocument();
    expect(screen.getByText("123 SUPPLIER ROAD")).toBeInTheDocument();

    const supplierGstin = screen.getByTestId("print-view-supplier-gstin");
    expect(supplierGstin).toHaveTextContent("NOT APPLICABLE");

    const iociGstin = screen.getByTestId("print-view-iocl-gstin");
    expect(iociGstin).toHaveTextContent("27AAACI1681G1ZP");
  });

  it("renders one row per line item with Sr.No, description, and formatted amount", () => {
    render(<RunsheetBillPrintView record={RECORD} />);

    expect(screen.getByText("EXTRA CHARGE")).toBeInTheDocument();
    expect(screen.getByText("₹5,000.00")).toBeInTheDocument();
    expect(screen.getByText("₹1,200.00")).toBeInTheDocument();
  });

  it("renders the total, amount in words, and signature block", () => {
    const { container } = render(<RunsheetBillPrintView record={RECORD} />);

    expect(container).toHaveTextContent("Total Amount: ₹6,200.00");
    expect(container).toHaveTextContent("Amount in words: SIX THOUSAND TWO HUNDRED RUPEES ONLY");
    expect(container).toHaveTextContent("For SHREE DATTA CARRIERS");
    expect(screen.getByText("Authorized Signatory")).toBeInTheDocument();
  });
});
