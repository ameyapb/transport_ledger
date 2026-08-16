import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTableToolbar } from "./documents-table-toolbar";

const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn() }));
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: vi.fn().mockResolvedValue({ success: true }),
}));

const mockRefresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) } }));

const columns = [{ id: "c1", key: "srNo", label: "SR", type: "text" as const, sortOrder: 1 }];

describe("DocumentsTableToolbar", () => {
  beforeEach(() => {
    mockAddDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders the Add Row and Columns buttons", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });

  it("calls addDocRow, notifies onRowAdded, and refreshes on Add Row click", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r1" });
    const onRowAdded = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={onRowAdded}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await vi.waitFor(() => expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1" }));
    expect(onRowAdded).toHaveBeenCalledWith("r1");
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh or notify onRowAdded when Add Row fails", async () => {
    mockAddDocRow.mockResolvedValue({ success: false, error: "boom" });
    const onRowAdded = vi.fn();
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        onRowAdded={onRowAdded}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(onRowAdded).not.toHaveBeenCalled();
  });

  it("does not render a Manage Columns button at rest when isAdmin is true", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Columns dialog from within the Columns popover when isAdmin is true", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^columns$/i }));
    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(screen.getByText("Manage columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete sr/i })).toBeInTheDocument();
  });
});
