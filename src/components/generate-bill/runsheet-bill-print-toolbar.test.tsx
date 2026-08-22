import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RunsheetBillPrintToolbar } from "./runsheet-bill-print-toolbar";
import type { RunsheetBillRecord } from "@/lib/supabase/queries/runsheet-bill-by-id";

const RECORD: RunsheetBillRecord = {
  id: "bill-1",
  iocl_bill_number: "IOCL-100",
  bill_date: "2026-08-01",
  vendor_code: null,
  bill_no: null,
  supplier_name: "SHREE DATTA CARRIERS",
  supplier_address: null,
  site_label: null,
  site_address: null,
  gstin_na: null,
  gstin_number: null,
  reverse_charge: "YES",
  place_of_supply: null,
  period_from: null,
  period_to: null,
  hsn_sac: null,
  line_items: [],
};

const mockExportRunsheetBillXlsx = vi.fn();
vi.mock("@/lib/actions/export-runsheet-bill-xlsx", () => ({
  exportRunsheetBillXlsx: (...args: unknown[]) => mockExportRunsheetBillXlsx(...args),
}));

const mockDownloadBlob = vi.fn();
vi.mock("@/lib/utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils")>();
  return { ...actual, downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args) };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillPrintToolbar", () => {
  beforeEach(() => {
    mockExportRunsheetBillXlsx.mockReset();
    mockDownloadBlob.mockReset();
    window.print = vi.fn();
  });

  it("calls window.print when the Print button is clicked", async () => {
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /print/i }));

    expect(window.print).toHaveBeenCalled();
  });

  it("downloads the xlsx file when Export Excel succeeds", async () => {
    const { toast } = await import("sonner");
    mockExportRunsheetBillXlsx.mockResolvedValue({ success: true, base64: btoa("data") });
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(mockExportRunsheetBillXlsx).toHaveBeenCalledWith(RECORD);
    expect(mockDownloadBlob).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Excel file downloaded");
  });

  it("shows an error toast when Export Excel fails", async () => {
    const { toast } = await import("sonner");
    mockExportRunsheetBillXlsx.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<RunsheetBillPrintToolbar record={RECORD} />);

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(toast.error).toHaveBeenCalledWith("Could not generate the Excel file. Please try again.");
    expect(mockDownloadBlob).not.toHaveBeenCalled();
  });
});
