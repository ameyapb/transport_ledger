import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AddDocPartitionControl } from "./add-doc-partition-control";

const mockAddDocPartition = vi.fn();
vi.mock("@/lib/actions/add-doc-partition", () => ({
  addDocPartition: (...args: unknown[]) => mockAddDocPartition(...args),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("AddDocPartitionControl", () => {
  beforeEach(() => {
    mockAddDocPartition.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders a collapsed + Add Partition button", () => {
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    expect(screen.getByRole("button", { name: /add partition/i })).toBeInTheDocument();
  });

  it("expands an inline name field when clicked", async () => {
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));

    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("submits, refreshes, calls onCreated with the new id, and collapses on success", async () => {
    mockAddDocPartition.mockResolvedValue({ success: true, partitionId: "new-p" });
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={onCreated} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockAddDocPartition).toHaveBeenCalledWith({ name: "Fixed Deposits" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledWith("new-p");
    await waitFor(() => expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument());
  });

  it("shows an error toast and stays expanded when the create fails", async () => {
    mockAddDocPartition.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("collapses without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(<AddDocPartitionControl onCreated={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /add partition/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
    expect(mockAddDocPartition).not.toHaveBeenCalled();
  });
});
