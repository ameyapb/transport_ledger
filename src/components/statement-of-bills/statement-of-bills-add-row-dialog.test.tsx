import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { StatementOfBillsAddRowDialog } from "./statement-of-bills-add-row-dialog";

const mockAddStatementOfBillRow = vi.fn();
vi.mock("@/lib/actions/add-statement-of-bill-row", () => ({
  addStatementOfBillRow: (...args: unknown[]) => mockAddStatementOfBillRow(...args),
}));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: { success: (...args: unknown[]) => mockToastSuccess(...args), error: (...args: unknown[]) => mockToastError(...args) },
}));

describe("StatementOfBillsAddRowDialog", () => {
  beforeEach(() => {
    mockAddStatementOfBillRow.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });

  it("renders one labeled input per Statement of Bills column, typed to match kind", () => {
    render(<StatementOfBillsAddRowDialog open onOpenChange={vi.fn()} onRowAdded={vi.fn()} />);

    expect(screen.getByRole("textbox", { name: "Bill No" })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: "Loaded Qty" })).toBeInTheDocument();
    expect(screen.getByLabelText("Bill Date")).toHaveAttribute("type", "date");
    expect(screen.getByRole("spinbutton", { name: "Bill Value" })).toBeInTheDocument();
  });

  it("does not render any inputs when the dialog is closed", () => {
    render(<StatementOfBillsAddRowDialog open={false} onOpenChange={vi.fn()} onRowAdded={vi.fn()} />);

    expect(screen.queryByRole("textbox", { name: "Bill No" })).not.toBeInTheDocument();
  });

  it("submits the filled values, notifies onRowAdded, and closes the dialog on success", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: true, rowId: "row-9" });
    const onRowAdded = vi.fn();
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={onRowAdded} />);

    await user.type(screen.getByRole("textbox", { name: "Bill No" }), "IOCL-100");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockAddStatementOfBillRow).toHaveBeenCalled());
    const submittedValues = mockAddStatementOfBillRow.mock.calls[0][0];
    expect(submittedValues.bill_no).toBe("IOCL-100");
    expect(onRowAdded).toHaveBeenCalledWith("row-9");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows an error toast and keeps the dialog open when the add fails", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: false, error: "boom" });
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => expect(mockToastError).toHaveBeenCalledWith("boom"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(<StatementOfBillsAddRowDialog open onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: /cancel/i }));

    expect(mockAddStatementOfBillRow).not.toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("resets field values after a successful submit closes and the dialog reopens", async () => {
    mockAddStatementOfBillRow.mockResolvedValue({ success: true, rowId: "row-9" });
    const user = userEvent.setup();
    let open = true;
    const onOpenChange = vi.fn((next: boolean) => {
      open = next;
    });
    const { rerender } = render(
      <StatementOfBillsAddRowDialog open={open} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />,
    );

    await user.type(screen.getByRole("textbox", { name: "Bill No" }), "IOCL-100");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));
    await vi.waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));

    rerender(<StatementOfBillsAddRowDialog open={false} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);
    rerender(<StatementOfBillsAddRowDialog open={true} onOpenChange={onOpenChange} onRowAdded={vi.fn()} />);

    expect(screen.getByRole("textbox", { name: "Bill No" })).toHaveValue("");
  });
});
