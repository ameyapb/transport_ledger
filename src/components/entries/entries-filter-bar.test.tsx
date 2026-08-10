import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EntriesFilterBar } from "./entries-filter-bar";
import { ENTRIES_STATUS_FILTER_ALL } from "@/lib/entries/filter-entries";

function renderFilterBar(overrides: Partial<React.ComponentProps<typeof EntriesFilterBar>> = {}) {
  const props = {
    search: "",
    onSearchChange: vi.fn(),
    paymentStatus: ENTRIES_STATUS_FILTER_ALL,
    onPaymentStatusChange: vi.fn(),
    tollStatus: ENTRIES_STATUS_FILTER_ALL,
    onTollStatusChange: vi.fn(),
    ...overrides,
  };
  render(<EntriesFilterBar {...props} />);
  return props;
}

describe("EntriesFilterBar", () => {
  it("renders a search input showing the current search value", () => {
    renderFilterBar({ search: "MH01" });

    expect(screen.getByRole("textbox", { name: /search/i })).toHaveValue("MH01");
  });

  it("calls onSearchChange as the user types", async () => {
    const user = userEvent.setup();
    const props = renderFilterBar();

    await user.type(screen.getByRole("textbox", { name: /search/i }), "a");

    expect(props.onSearchChange).toHaveBeenCalledWith("a");
  });

  it("renders payment status and toll status selects with All as default label", () => {
    renderFilterBar();

    expect(screen.getByRole("combobox", { name: /payment status/i })).toHaveTextContent("All");
    expect(screen.getByRole("combobox", { name: /toll status/i })).toHaveTextContent("All");
  });
});
