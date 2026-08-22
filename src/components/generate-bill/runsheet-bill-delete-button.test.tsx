import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RunsheetBillDeleteButton } from "./runsheet-bill-delete-button";

const mockDeleteRunsheetBill = vi.fn();
vi.mock("@/lib/actions/delete-runsheet-bill", () => ({
  deleteRunsheetBill: (...args: unknown[]) => mockDeleteRunsheetBill(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("RunsheetBillDeleteButton", () => {
  beforeEach(() => {
    mockDeleteRunsheetBill.mockReset();
  });

  it("opens a confirm dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={() => {}} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/delete this\?/i)).toBeInTheDocument();
    expect(mockDeleteRunsheetBill).not.toHaveBeenCalled();
  });

  it("calls deleteRunsheetBill and onDeleted after confirming", async () => {
    const user = userEvent.setup();
    mockDeleteRunsheetBill.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteRunsheetBill).toHaveBeenCalledWith({ id: "bill-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows an error toast and does not call onDeleted when the delete fails", async () => {
    const { toast } = await import("sonner");
    const user = userEvent.setup();
    mockDeleteRunsheetBill.mockResolvedValue({ success: false, error: "nope" });
    const onDeleted = vi.fn();
    render(<RunsheetBillDeleteButton billId="bill-1" billLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("nope");
    });
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
