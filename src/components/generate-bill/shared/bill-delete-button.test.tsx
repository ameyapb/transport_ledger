import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BillDeleteButton } from "./bill-delete-button";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("BillDeleteButton", () => {
  const deleteBill = vi.fn();

  beforeEach(() => {
    deleteBill.mockReset();
  });

  it("opens a confirm dialog before deleting", async () => {
    const user = userEvent.setup();
    render(
      <BillDeleteButton
        billId="bill-1"
        billLabel="IOCL-100"
        onDeleted={() => {}}
        deleteBill={deleteBill}
        successMessage="Bill deleted"
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/delete this\?/i)).toBeInTheDocument();
    expect(deleteBill).not.toHaveBeenCalled();
  });

  it("calls deleteBill and onDeleted after confirming", async () => {
    const user = userEvent.setup();
    deleteBill.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(
      <BillDeleteButton
        billId="bill-1"
        billLabel="IOCL-100"
        onDeleted={onDeleted}
        deleteBill={deleteBill}
        successMessage="Bill deleted"
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(deleteBill).toHaveBeenCalledWith({ id: "bill-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows an error toast and does not call onDeleted when the delete fails", async () => {
    const { toast } = await import("sonner");
    const user = userEvent.setup();
    deleteBill.mockResolvedValue({ success: false, error: "nope" });
    const onDeleted = vi.fn();
    render(
      <BillDeleteButton
        billId="bill-1"
        billLabel="IOCL-100"
        onDeleted={onDeleted}
        deleteBill={deleteBill}
        successMessage="Bill deleted"
      />,
    );

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("nope");
    });
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
