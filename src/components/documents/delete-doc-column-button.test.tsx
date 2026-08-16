import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocColumnButton } from "./delete-doc-column-button";

const mockDeleteDocColumn = vi.fn();
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: (...args: unknown[]) => mockDeleteDocColumn(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => mockToastError(...args), success: (...args: unknown[]) => mockToastSuccess(...args) } }));

describe("DeleteDocColumnButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a confirmation dialog before deleting", async () => {
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));

    expect(screen.getByText(/delete "expiry date"/i)).toBeInTheDocument();
    expect(mockDeleteDocColumn).not.toHaveBeenCalled();
  });

  it("calls deleteDocColumn and refreshes on confirm", async () => {
    mockDeleteDocColumn.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocColumn).toHaveBeenCalledWith({ columnId: "col-1" }));
    expect(mockToastSuccess).toHaveBeenCalledWith("Column deleted");
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when the action fails", async () => {
    mockDeleteDocColumn.mockResolvedValue({ success: false, error: "Could not delete the column. Please try again." });
    const user = userEvent.setup();
    render(<DeleteDocColumnButton columnId="col-1" columnLabel="Expiry Date" />);

    await user.click(screen.getByRole("button", { name: /delete expiry date/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not delete the column. Please try again."));
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
