import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocRowButton } from "./delete-doc-row-button";

const mockDeleteDocRow = vi.fn();
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: (...args: unknown[]) => mockDeleteDocRow(...args) }));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

describe("DeleteDocRowButton", () => {
  beforeEach(() => {
    mockDeleteDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("opens a confirm dialog naming the row when the delete icon is clicked", async () => {
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));

    expect(screen.getByText(/MH-12-AB-1234/)).toBeInTheDocument();
  });

  it("calls deleteDocRow, toasts, and refreshes when the dialog is confirmed", async () => {
    mockDeleteDocRow.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocRow).toHaveBeenCalledWith({ rowId: "r1" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it("does not call deleteDocRow when the dialog is cancelled", async () => {
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockDeleteDocRow).not.toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when the delete fails", async () => {
    mockDeleteDocRow.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<DeleteDocRowButton rowId="r1" rowLabel="MH-12-AB-1234" />);

    await user.click(screen.getByRole("button", { name: /delete/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
