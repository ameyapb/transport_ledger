import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const mockAddDocColumn = vi.fn();
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: (...args: unknown[]) => mockAddDocColumn(...args) }));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

const columns: DocColumn[] = [
  { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
  { id: "c2", key: "name", label: "Name", type: "text", sortOrder: 2 },
  { id: "c3", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 3 },
];

describe("DocColumnVisibilityPopover", () => {
  beforeEach(() => {
    mockAddDocColumn.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders a Columns trigger button", () => {
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });

  it("lists every column with a checked checkbox when all are visible", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.getByRole("checkbox", { name: "SR" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Name" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Expiry Date" })).toBeChecked();
  });

  it("unchecking a column calls onVisibleColumnKeysChange without that key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate"]);
  });

  it("checking a hidden column calls onVisibleColumnKeysChange with that key added", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate", "name"]);
  });

  it("Select all calls onVisibleColumnKeysChange with every column key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={onChange}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /select all/i }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "name", "expiryDate"]);
  });

  it("does not render a Clear all control", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.queryByRole("button", { name: /clear all/i })).not.toBeInTheDocument();
  });

  it("expands an inline label + type form when Add column is clicked", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /add column/i }));

    expect(screen.getByLabelText(/column label/i)).toBeInTheDocument();
  });

  it("submits the inline add-column form and refreshes", async () => {
    mockAddDocColumn.mockResolvedValue({ success: true, columnId: "c4" });
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.type(screen.getByLabelText(/column label/i), "Policy No");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    await vi.waitFor(() =>
      expect(mockAddDocColumn).toHaveBeenCalledWith({ partitionId: "p1", label: "Policy No", type: "text" }),
    );
    expect(mockRefresh).toHaveBeenCalled();
  });

  it("collapses the inline add-column form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/column label/i)).not.toBeInTheDocument();
    expect(mockAddDocColumn).not.toHaveBeenCalled();
  });

  it("does not render a Manage Columns entry when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onManageColumnsClick={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("calls onManageColumnsClick and closes the popover when Manage Columns is clicked", async () => {
    const user = userEvent.setup();
    const onManageColumnsClick = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        onManageColumnsClick={onManageColumnsClick}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(onManageColumnsClick).toHaveBeenCalled();
  });
});
