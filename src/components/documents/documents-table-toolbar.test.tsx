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
        ageColumn={null}
        warnDays={30}
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });

  it("opens the Add Row dialog on Add Row click, without calling addDocRow yet", async () => {
    const user = userEvent.setup();
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin={false}
        ageColumn={null}
        warnDays={30}
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));

    expect(screen.getByRole("textbox", { name: "SR" })).toBeInTheDocument();
    expect(mockAddDocRow).not.toHaveBeenCalled();
  });

  it("calls addDocRow with filled values, notifies onRowAdded, and closes the dialog on submit", async () => {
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
        ageColumn={null}
        warnDays={30}
        onRowAdded={onRowAdded}
      />,
    );

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "1");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1", values: { srNo: "1" } }));
    expect(onRowAdded).toHaveBeenCalledWith("r1");
    expect(mockToastSuccess).toHaveBeenCalled();
    await vi.waitFor(() => expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument());
  });

  it("does not render a Manage Columns button at rest when isAdmin is true", () => {
    render(
      <DocumentsTableToolbar
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={vi.fn()}
        isAdmin
        ageColumn={null}
        warnDays={30}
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
        ageColumn={null}
        warnDays={30}
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^columns$/i }));
    await user.click(screen.getByRole("button", { name: /manage columns/i }));

    expect(screen.getByText("Manage columns")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete sr/i })).toBeInTheDocument();
  });
});
