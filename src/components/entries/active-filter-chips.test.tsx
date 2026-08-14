import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActiveFilterChips, describeColumnFilter } from "./active-filter-chips";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

describe("describeColumnFilter", () => {
  it("describes a text filter as 'Label: value'", () => {
    expect(describeColumnFilter({ columnKey: "driver_name", type: "text", value: "Ram" })).toBe("Driver: Ram");
  });

  it("describes an enum filter using the status label", () => {
    expect(describeColumnFilter({ columnKey: "payment_status", type: "enum", value: "paid" })).toBe(
      "Payment Status: Paid",
    );
  });

  it("describes a date-range filter with both bounds", () => {
    expect(
      describeColumnFilter({
        columnKey: "date_of_loading",
        type: "date-range",
        value: { from: "2026-01-01", to: "2026-01-31" },
      }),
    ).toBe("Date of Loading: 2026-01-01 to 2026-01-31");
  });
});

describe("ActiveFilterChips", () => {
  it("renders nothing when there are no active filters", () => {
    const { container } = render(<ActiveFilterChips columnFilters={[]} onColumnFiltersChange={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a chip per active filter and removes it on click", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const filters: ColumnFilter[] = [
      { columnKey: "driver_name", type: "text", value: "Ram" },
      { columnKey: "payment_status", type: "enum", value: "paid" },
    ];
    render(<ActiveFilterChips columnFilters={filters} onColumnFiltersChange={onChange} />);

    expect(screen.getByText(/Driver: Ram/)).toBeInTheDocument();
    expect(screen.getByText(/Payment Status: Paid/)).toBeInTheDocument();

    const removeButtons = screen.getAllByRole("button", { name: "Remove filter" });
    await user.click(removeButtons[0]);

    expect(onChange).toHaveBeenCalledWith([filters[1]]);
  });
});
