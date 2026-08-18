import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { PartitionsManagePopover } from "./partitions-manage-popover";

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

describe("PartitionsManagePopover", () => {
  beforeEach(() => {
    mockAddDocPartition.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders nothing when not editable and not admin", () => {
    const { container } = render(
      <PartitionsManagePopover
        editable={false}
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a + Partition trigger when editable", () => {
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("shows the inline add-partition form when editable and opened", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("does not show the add-partition form when not editable, even if admin", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable={false}
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
  });

  it("submits the inline add-partition form, refreshes, and calls onCreated", async () => {
    mockAddDocPartition.mockResolvedValue({ success: true, partitionId: "new-p" });
    const onCreated = vi.fn();
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={onCreated}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockAddDocPartition).toHaveBeenCalledWith({ name: "Fixed Deposits" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledWith("new-p");
  });

  it("shows an error toast and keeps the form open when the create fails", async () => {
    mockAddDocPartition.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /^create$/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(screen.getByLabelText(/partition name/i)).toBeInTheDocument();
  });

  it("does not render a Manage Partitions entry when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByRole("button", { name: /manage partitions/i })).not.toBeInTheDocument();
  });

  it("renders a + Partition trigger for admin-only (not editable) so Manage Partitions is reachable", async () => {
    const user = userEvent.setup();
    const onManagePartitionsClick = vi.fn();
    render(
      <PartitionsManagePopover
        editable={false}
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={onManagePartitionsClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(onManagePartitionsClick).toHaveBeenCalled();
  });

  it("calls onManagePartitionsClick and closes the popover when Manage Partitions is clicked", async () => {
    const user = userEvent.setup();
    const onManagePartitionsClick = vi.fn();
    render(
      <PartitionsManagePopover
        editable
        isAdmin
        onCreated={vi.fn()}
        onManagePartitionsClick={onManagePartitionsClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(onManagePartitionsClick).toHaveBeenCalled();
    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
  });

  it("collapses the add-partition form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(
      <PartitionsManagePopover
        editable
        isAdmin={false}
        onCreated={vi.fn()}
        onManagePartitionsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.type(screen.getByLabelText(/partition name/i), "Fixed Deposits");
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/partition name/i)).not.toBeInTheDocument();
    expect(mockAddDocPartition).not.toHaveBeenCalled();
  });
});
