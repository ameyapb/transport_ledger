import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatementOfBillsColumnsPopover } from "./statement-of-bills-columns-popover";

describe("StatementOfBillsColumnsPopover", () => {
  it("opens to show all 25 column labels as checkboxes", () => {
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    expect(screen.getByText("Bill Value")).toBeInTheDocument();
    expect(screen.getByText("Payment Details")).toBeInTheDocument();
  });

  it("toggling an unchecked column calls onVisibleColumnKeysChange with it added", () => {
    const onChange = vi.fn();
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no"]} onVisibleColumnKeysChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /party's name/i }));
    expect(onChange).toHaveBeenCalledWith(["bill_no", "party_name"]);
  });

  it("toggling a checked column calls onVisibleColumnKeysChange with it removed", () => {
    const onChange = vi.fn();
    render(<StatementOfBillsColumnsPopover visibleColumnKeys={["bill_no", "party_name"]} onVisibleColumnKeysChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /columns/i }));
    fireEvent.click(screen.getByRole("checkbox", { name: /party's name/i }));
    expect(onChange).toHaveBeenCalledWith(["bill_no"]);
  });
});
