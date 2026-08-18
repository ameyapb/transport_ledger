import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AddDocRowDialog } from "./add-doc-row-dialog";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const mockAddDocRow = vi.fn();
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: (...args: unknown[]) => mockAddDocRow(...args) }));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

const columns: DocColumn[] = [
  { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
  { id: "c2", key: "kl1", label: "KL", type: "number", sortOrder: 2 },
  { id: "c3", key: "regDate", label: "Reg. Date / Age", type: "date", sortOrder: 3 },
];

describe("AddDocRowDialog", () => {
  beforeEach(() => {
    mockAddDocRow.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders one labeled input per column, typed to match the column type", () => {
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.getByRole("textbox", { name: "SR" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "KL" })).toBeInTheDocument();
    expect(screen.getByLabelText("Reg. Date / Age")).toHaveAttribute("type", "date");
  });

  it("does not render any inputs when the dialog is closed", () => {
    render(
      <AddDocRowDialog
        open={false}
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument();
  });

  it("submits the filled values, notifies onRowAdded, and closes the dialog on success", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r9" });
    const onRowAdded = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={onOpenChange}
        onRowAdded={onRowAdded}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "SR" }), "5");
    await user.type(screen.getByRole("spinbutton", { name: "KL" }), "28");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() =>
      expect(mockAddDocRow).toHaveBeenCalledWith({ partitionId: "p1", values: { srNo: "5", kl1: "28", regDate: "" } }),
    );
    expect(onRowAdded).toHaveBeenCalledWith("r9");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an error toast and keeps the dialog open when the add fails", async () => {
    mockAddDocRow.mockResolvedValue({ success: false, error: "boom" });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={onOpenChange}
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={onOpenChange}
        onRowAdded={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockAddDocRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("renders a live preview panel with one line per column, blank when the form is empty", () => {
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("SR")).toBeInTheDocument();
    expect(within(preview).getByText("KL")).toBeInTheDocument();
    expect(within(preview).getByText("Reg. Date / Age")).toBeInTheDocument();
    expect(within(preview).queryByText("Expired")).not.toBeInTheDocument();
    expect(within(preview).queryByText("Warning")).not.toBeInTheDocument();
    expect(within(preview).queryByText("OK")).not.toBeInTheDocument();
  });

  it("shows a live Expired badge in the preview when a plain expiry date column is typed past due", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2020-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("Expired")).toBeInTheDocument();
  });

  it("shows no badge in the preview for a date far outside the warning window", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2099-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).queryByText("Expired")).not.toBeInTheDocument();
    expect(within(preview).queryByText("Warning")).not.toBeInTheDocument();
  });

  it("uses the vehicle-age status, not plain expiry status, in the preview when the column matches ageColumn", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn="regDate"
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Reg. Date / Age"), "2010-01-01");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("Expired")).toBeInTheDocument();
  });

  it("shows the typed value as plain text with no badge in the preview for non-date columns", async () => {
    const user = userEvent.setup();
    render(
      <AddDocRowDialog
        open
        partitionId="p1"
        columns={columns}
        ageColumn={null}
        warnDays={30}
        onOpenChange={vi.fn()}
        onRowAdded={vi.fn()}
      />,
    );

    await user.type(screen.getByRole("textbox", { name: "SR" }), "5");

    const preview = screen.getByTestId("add-doc-row-preview");
    expect(within(preview).getByText("5")).toBeInTheDocument();
  });
});
