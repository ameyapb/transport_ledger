import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTableToolbar } from "./documents-table-toolbar";

const mockAddDocColumn = vi.fn();
const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: (...args: unknown[]) => mockAddDocColumn(...args) }));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));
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
    mockAddDocColumn.mockReset();
    mockAddDocRow.mockReset();
    mockRefresh.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders Add Row and Add Column buttons", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add column/i })).toBeInTheDocument();
  });

  it("calls addDocRow and refreshes on Add Row click", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r1" });
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await waitFor(() => expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1" }));
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockToastSuccess).toHaveBeenCalled();
  });

  it("shows an error toast and does not refresh when Add Row fails", async () => {
    mockAddDocRow.mockResolvedValue({ success: false, error: "boom" });
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("expands an inline label + type form when Add Column is clicked", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add column/i }));

    expect(screen.getByLabelText(/column label/i)).toBeInTheDocument();
  });

  it("submits the inline form, refreshes, and collapses back to the button on success", async () => {
    mockAddDocColumn.mockResolvedValue({ success: true, columnId: "c1" });
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.type(screen.getByLabelText(/column label/i), "Policy No");
    await user.click(screen.getByRole("button", { name: /^add$/i }));

    await waitFor(() =>
      expect(mockAddDocColumn).toHaveBeenCalledWith({ partitionId: "p1", label: "Policy No", type: "text" }),
    );
    expect(mockRefresh).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByLabelText(/column label/i)).not.toBeInTheDocument());
  });

  it("collapses the inline form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add column/i }));
    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(screen.queryByLabelText(/column label/i)).not.toBeInTheDocument();
    expect(mockAddDocColumn).not.toHaveBeenCalled();
  });

  it("renders the Columns visibility popover trigger", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });

  it("does not render the Manage Columns button when isAdmin is false", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
      />,
    );

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Columns dialog listing the current columns when isAdmin is true", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
      />,
    );

    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(screen.getByText("Manage columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete sr/i })).toBeInTheDocument();
  });
});
