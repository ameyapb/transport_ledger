import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BillPrintToolbar } from "./bill-print-toolbar";

const mockDownloadBlob = vi.fn();
vi.mock("@/lib/utils", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils")>();
  return { ...actual, downloadBlob: (...args: unknown[]) => mockDownloadBlob(...args) };
});

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("BillPrintToolbar", () => {
  const exportXlsx = vi.fn();

  beforeEach(() => {
    exportXlsx.mockReset();
    mockDownloadBlob.mockReset();
    window.print = vi.fn();
  });

  it("calls window.print when the Print button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <BillPrintToolbar
        exportXlsx={exportXlsx}
        fileBasename="toll-bill"
        exportErrorMessage="Could not generate the Excel file. Please try again."
        exportSuccessMessage="Excel file downloaded"
      />,
    );

    await user.click(screen.getByRole("button", { name: /print/i }));

    expect(window.print).toHaveBeenCalled();
  });

  it("downloads the xlsx file when Export Excel succeeds", async () => {
    const { toast } = await import("sonner");
    exportXlsx.mockResolvedValue({ success: true, base64: btoa("data") });
    const user = userEvent.setup();
    render(
      <BillPrintToolbar
        exportXlsx={exportXlsx}
        fileBasename="toll-bill"
        exportErrorMessage="Could not generate the Excel file. Please try again."
        exportSuccessMessage="Excel file downloaded"
      />,
    );

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(exportXlsx).toHaveBeenCalled();
    expect(mockDownloadBlob).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Excel file downloaded");
  });

  it("shows an error toast when Export Excel fails", async () => {
    const { toast } = await import("sonner");
    exportXlsx.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(
      <BillPrintToolbar
        exportXlsx={exportXlsx}
        fileBasename="toll-bill"
        exportErrorMessage="Could not generate the Excel file. Please try again."
        exportSuccessMessage="Excel file downloaded"
      />,
    );

    await user.click(screen.getByRole("button", { name: /export excel/i }));

    expect(toast.error).toHaveBeenCalledWith("Could not generate the Excel file. Please try again.");
    expect(mockDownloadBlob).not.toHaveBeenCalled();
  });
});
