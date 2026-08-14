import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FiltersPopover } from "./filters-popover";
import type { ColumnFilter } from "@/lib/entries/filter-entries";

function renderPopover(overrides: Partial<React.ComponentProps<typeof FiltersPopover>> = {}) {
  const props = {
    columnFilters: [] as ColumnFilter[],
    onColumnFiltersChange: vi.fn(),
    ...overrides,
  };
  render(<FiltersPopover {...props} />);
  return props;
}

describe("FiltersPopover", () => {
  it("renders a Filters trigger with no count badge when no filters are active", () => {
    renderPopover();

    const trigger = screen.getByRole("button", { name: "Filters" });
    expect(trigger).toBeInTheDocument();
    expect(screen.queryByText(/^\d+$/)).not.toBeInTheDocument();
  });

  it("shows a count badge matching the number of active filters", () => {
    renderPopover({
      columnFilters: [
        { columnKey: "vehicle_no", type: "text", value: "123" },
        { columnKey: "payment_status", type: "enum", value: "paid" },
      ],
    });

    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("opens to show every filterable field grouped by column group, including Payment and Toll Status", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(screen.getByText("Identity")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Toll")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Vehicle No" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Payment Status" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Toll Status" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "SR No" })).not.toBeInTheDocument();
  });

  it("calls onColumnFiltersChange with a new text filter as soon as a text field is typed into", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByRole("textbox", { name: "Vehicle No" }), "1");

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "vehicle_no", type: "text", value: "1" },
    ]);
  });

  it("calls onColumnFiltersChange with an enum filter as soon as a status dropdown is changed", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("combobox", { name: "Payment Status" }));
    await user.click(screen.getByRole("option", { name: "Paid" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "payment_status", type: "enum", value: "paid" },
    ]);
  });

  it("removes the filter when the enum dropdown is set back to Any", async () => {
    const user = userEvent.setup();
    const props = renderPopover({
      columnFilters: [{ columnKey: "payment_status", type: "enum", value: "paid" }],
    });

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("combobox", { name: "Payment Status" }));
    await user.click(screen.getByRole("option", { name: "All" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });

  it("updates a date-range filter when the From input changes", async () => {
    const user = userEvent.setup();
    const props = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByLabelText("Date of Loading from"), "2026-01-01");

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "date_of_loading", type: "date-range", value: { from: "2026-01-01", to: undefined } },
    ]);
  });

  it("filters the visible fields by the field-search box", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByPlaceholderText("Filter fields..."), "Vehicle No");

    expect(screen.getByRole("textbox", { name: "Vehicle No" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Company Name" })).not.toBeInTheDocument();
  });

  it("clears every filter when Clear all is clicked", async () => {
    const user = userEvent.setup();
    const props = renderPopover({
      columnFilters: [{ columnKey: "vehicle_no", type: "text", value: "123" }],
    });

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("button", { name: "Clear all" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });

  it("disables Clear all when there are no active filters", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(screen.getByRole("button", { name: "Clear all" })).toBeDisabled();
  });
});
