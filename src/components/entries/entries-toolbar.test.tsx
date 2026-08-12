import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesToolbar } from "./entries-toolbar";
import { ENTRIES_STATUS_FILTER_ALL } from "@/lib/entries/filter-entries";

function renderToolbar(overrides: Partial<React.ComponentProps<typeof EntriesToolbar>> = {}) {
  const props = {
    search: "",
    onSearchChange: vi.fn(),
    paymentStatus: ENTRIES_STATUS_FILTER_ALL,
    onPaymentStatusChange: vi.fn(),
    tollStatus: ENTRIES_STATUS_FILTER_ALL,
    onTollStatusChange: vi.fn(),
    resultCount: 8,
    totalCount: 8,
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

  it("shows the result count relative to the total", () => {
    renderToolbar({ resultCount: 3, totalCount: 8 });

    expect(screen.getByText("3 of 8 shown")).toBeInTheDocument();
  });
});
