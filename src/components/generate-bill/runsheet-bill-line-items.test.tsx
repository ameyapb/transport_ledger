import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunsheetBillLineItems, type RunsheetBillLineItemState } from "./runsheet-bill-line-items";

function buildLineItem(overrides: Partial<RunsheetBillLineItemState> = {}): RunsheetBillLineItemState {
  return { key: "1", description: "AUTO DESC", amount: "1000", autoDescription: "AUTO DESC", ...overrides };
}

describe("RunsheetBillLineItems", () => {
  it("renders one row per line item with Sr.No derived from position", () => {
    render(
      <RunsheetBillLineItems
        lineItems={[buildLineItem({ key: "1" }), buildLineItem({ key: "2" })]}
        onChange={vi.fn()}
        buildAutoDescription={() => "NEW AUTO DESC"}
      />,
    );

    expect(screen.getAllByRole("row")).toHaveLength(3); // header + 2 rows
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("appends a pre-filled row using buildAutoDescription when Add Line is clicked", async () => {
    const onChange = vi.fn();
    render(
      <RunsheetBillLineItems lineItems={[]} onChange={onChange} buildAutoDescription={() => "SITE Transport  BILL for the period of  X"} />,
    );

    await userEvent.click(screen.getByRole("button", { name: /add line/i }));

    expect(onChange).toHaveBeenCalledWith([
      expect.objectContaining({
        description: "SITE Transport  BILL for the period of  X",
        autoDescription: "SITE Transport  BILL for the period of  X",
        amount: "",
      }),
    ]);
  });

  it("removes a row, leaving the remaining rows renumbered by position", async () => {
    const onChange = vi.fn();
    render(
      <RunsheetBillLineItems
        lineItems={[buildLineItem({ key: "1" }), buildLineItem({ key: "2", description: "SECOND" })]}
        onChange={onChange}
        buildAutoDescription={() => ""}
      />,
    );

    await userEvent.click(screen.getAllByRole("button", { name: /remove/i })[0]);

    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ key: "2", description: "SECOND" })]);
  });

  it("uppercases description on change", async () => {
    const onChange = vi.fn();
    render(
      <RunsheetBillLineItems lineItems={[buildLineItem({ description: "" })]} onChange={onChange} buildAutoDescription={() => ""} />,
    );

    await userEvent.type(screen.getByRole("textbox"), "a");

    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ description: "A" })]);
  });
});
