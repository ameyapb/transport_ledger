import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesToolbar } from "./entries-toolbar";
import { ENTRIES_STATUS_FILTER_ALL } from "@/lib/entries/filter-entries";
import { TABLE_ROW_DENSITY } from "@/lib/constants/table-density";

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
