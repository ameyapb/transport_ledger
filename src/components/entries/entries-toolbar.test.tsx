import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesToolbar } from "./entries-toolbar";
import { ENTRIES_STATUS_FILTER_ALL } from "@/lib/entries/filter-entries";
import type { ColumnFilter } from "@/lib/entries/filter-entries";
import { TABLE_ROW_DENSITY } from "@/lib/constants/table-density";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";

function renderToolbar(overrides: Partial<React.ComponentProps<typeof EntriesToolbar>> = {}) {
  const props = {
    search: "",
    onSearchChange: vi.fn(),
    paymentStatus: ENTRIES_STATUS_FILTER_ALL,
    onPaymentStatusChange: vi.fn(),
    tollStatus: ENTRIES_STATUS_FILTER_ALL,
    onTollStatusChange: vi.fn(),
    rowDensity: TABLE_ROW_DENSITY.COMFORTABLE,
    onRowDensityChange: vi.fn(),
    isExportFilterActive: false,
    onClearExportFilter: vi.fn(),
    visibleColumnKeys: DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS,
    onVisibleColumnKeysChange: vi.fn(),
    columnFilters: [] as ColumnFilter[],
    onColumnFiltersChange: vi.fn(),
    ...overrides,
  };
  render(<EntriesToolbar {...props} />);
  return props;
}

describe("EntriesToolbar", () => {
  it("renders a search input showing the current search value", () => {
    renderToolbar({ search: "MH01" });

    expect(screen.getByRole("textbox", { name: /search/i })).toHaveValue("MH01");
  });

  it("calls onSearchChange as the user types", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "a");

    expect(props.onSearchChange).toHaveBeenCalledWith("a");
  });

  it("renders payment status and toll status selects with All as default label", () => {
    renderToolbar();

    expect(screen.getByRole("combobox", { name: /payment status/i })).toHaveTextContent("All");
    expect(screen.getByRole("combobox", { name: /toll status/i })).toHaveTextContent("All");
  });

  it("marks the current row density option as pressed", () => {
    renderToolbar({ rowDensity: TABLE_ROW_DENSITY.COMPACT });

    expect(screen.getByRole("button", { name: /^compact density$/i })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^comfortable density$/i })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /^ultra-compact density$/i })).toHaveAttribute("aria-pressed", "false");
  });

  it("calls onRowDensityChange with the clicked density option", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.click(screen.getByRole("button", { name: /ultra-compact density/i }));

    expect(props.onRowDensityChange).toHaveBeenCalledWith(TABLE_ROW_DENSITY.ULTRA_COMPACT);
  });

  it("hides the export filter indicator when no export filter is active", () => {
    renderToolbar({ isExportFilterActive: false });

    expect(screen.queryByText("Export filter active")).not.toBeInTheDocument();
  });

  it("shows the export filter indicator when an export filter is active", () => {
    renderToolbar({ isExportFilterActive: true });

    expect(screen.getByText("Export filter active")).toBeInTheDocument();
  });

  it("calls onClearExportFilter when the indicator's clear button is clicked", async () => {
    const user = userEvent.setup();
    const props = renderToolbar({ isExportFilterActive: true });

    await user.click(screen.getByRole("button", { name: /clear export filter/i }));

    expect(props.onClearExportFilter).toHaveBeenCalledTimes(1);
  });
});

describe("EntriesToolbar column visibility", () => {
  it("renders a Columns trigger that opens the column visibility popover", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "Columns" }));

    expect(screen.getByText("Visible columns")).toBeInTheDocument();
  });
});

describe("EntriesToolbar generic column filter", () => {
  it("renders a column picker and, once a text column is chosen, a value input", async () => {
    const user = userEvent.setup();
    renderToolbar();

    await user.click(screen.getByRole("button", { name: "More filters" }));
    await user.click(screen.getByRole("combobox", { name: "Choose a column" }));
    await user.click(screen.getByRole("option", { name: "Driver" }));

    expect(screen.getByPlaceholderText("Value")).toBeInTheDocument();
  });

  it("calls onColumnFiltersChange with a new text ColumnFilter when Add filter is clicked", async () => {
    const user = userEvent.setup();
    const props = renderToolbar();

    await user.click(screen.getByRole("button", { name: "More filters" }));
    await user.click(screen.getByRole("combobox", { name: "Choose a column" }));
    await user.click(screen.getByRole("option", { name: "Driver" }));
    await user.type(screen.getByPlaceholderText("Value"), "Ram");
    await user.click(screen.getByRole("button", { name: "Add filter" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([
      { columnKey: "driver_name", type: "text", value: "Ram" },
    ]);
  });

  it("renders an existing column filter as a removable chip and calls onColumnFiltersChange without it on remove", async () => {
    const user = userEvent.setup();
    const existingFilter: ColumnFilter = { columnKey: "driver_name", type: "text", value: "Ram" };
    const props = renderToolbar({ columnFilters: [existingFilter] });

    expect(screen.getByText(/Driver: Ram/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove filter" }));

    expect(props.onColumnFiltersChange).toHaveBeenCalledWith([]);
  });
});
