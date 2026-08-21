import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteStatementOfBillRowButton } from "./delete-statement-of-bill-row-button";

const mockDeleteStatementOfBillRow = vi.fn();
vi.mock("@/lib/actions/delete-statement-of-bill-row", () => ({
  deleteStatementOfBillRow: (...args: unknown[]) => mockDeleteStatementOfBillRow(...args),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe("DeleteStatementOfBillRowButton", () => {
  beforeEach(() => {
    mockDeleteStatementOfBillRow.mockReset();
  });

  it("opens a confirm dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={() => {}} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/delete this\?/i)).toBeInTheDocument();
    expect(mockDeleteStatementOfBillRow).not.toHaveBeenCalled();
  });

  it("calls deleteStatementOfBillRow and onDeleted after confirming", async () => {
    const user = userEvent.setup();
    mockDeleteStatementOfBillRow.mockResolvedValue({ success: true });
    const onDeleted = vi.fn();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(mockDeleteStatementOfBillRow).toHaveBeenCalledWith({ id: "row-1" });
    });
    expect(onDeleted).toHaveBeenCalled();
  });

  it("shows an error toast and does not call onDeleted when the delete fails", async () => {
    const { toast } = await import("sonner");
    const user = userEvent.setup();
    mockDeleteStatementOfBillRow.mockResolvedValue({ success: false, error: "nope" });
    const onDeleted = vi.fn();
    render(<DeleteStatementOfBillRowButton rowId="row-1" rowLabel="IOCL-100" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("nope");
    });
    expect(onDeleted).not.toHaveBeenCalled();
  });
});
