import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DeleteDocPartitionButton } from "./delete-doc-partition-button";

const mockDeleteDocPartition = vi.fn();
vi.mock("@/lib/actions/delete-doc-partition", () => ({
  deleteDocPartition: (...args: unknown[]) => mockDeleteDocPartition(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...args: unknown[]) => mockToastError(...args), success: (...args: unknown[]) => mockToastSuccess(...args) } }));

describe("DeleteDocPartitionButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("opens a confirmation dialog before deleting", async () => {
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));

    expect(screen.getByText(/delete "dsc"/i)).toBeInTheDocument();
    expect(mockDeleteDocPartition).not.toHaveBeenCalled();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it("calls deleteDocPartition, fires onDeleted, and refreshes on confirm", async () => {
    mockDeleteDocPartition.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockDeleteDocPartition).toHaveBeenCalledWith({ partitionId: "p-1" }));
    expect(mockToastSuccess).toHaveBeenCalledWith("Partition deleted");
    expect(onDeleted).toHaveBeenCalled();
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("shows an error toast, does not call onDeleted, and does not refresh when the action fails", async () => {
    mockDeleteDocPartition.mockResolvedValue({ success: false, error: "Could not delete the partition. Please try again." });
    const user = userEvent.setup();
    const onDeleted = vi.fn();
    render(<DeleteDocPartitionButton partitionId="p-1" partitionLabel="DSC" onDeleted={onDeleted} />);

    await user.click(screen.getByRole("button", { name: /delete dsc/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("Could not delete the partition. Please try again."));
    expect(onDeleted).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});
