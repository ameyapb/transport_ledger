import { render, screen } from "@testing-library/react";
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
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />,
    );

    expect(screen.getByRole("textbox", { name: "SR" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "KL" })).toBeInTheDocument();
    expect(screen.getByLabelText("Reg. Date / Age")).toHaveAttribute("type", "date");
  });

  it("does not render any inputs when the dialog is closed", () => {
    render(
      <AddDocRowDialog open={false} partitionId="p1" columns={columns} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />,
    );

    expect(screen.queryByRole("textbox", { name: "SR" })).not.toBeInTheDocument();
  });

  it("submits the filled values, notifies onRowAdded, and closes the dialog on success", async () => {
    mockAddDocRow.mockResolvedValue({ success: true, rowId: "r9" });
    const onRowAdded = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={onRowAdded} />,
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
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(
      <AddDocRowDialog open partitionId="p1" columns={columns} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockAddDocRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
