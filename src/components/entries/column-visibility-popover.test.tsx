import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ColumnVisibilityPopover } from "./column-visibility-popover";
import { DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS } from "@/lib/constants/entries-filter";
import { EXPORT_COLUMN_KEYS } from "@/lib/constants/export-columns";

describe("ColumnVisibilityPopover", () => {
  it("opens to show a checkbox per export column, checked according to visibleColumnKeys", async () => {
    const user = userEvent.setup();
    render(
      <ColumnVisibilityPopover
        visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));

    expect(screen.getByRole("checkbox", { name: "Vehicle No" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "RTKM" })).not.toBeChecked();
  });

  it("calls onVisibleColumnKeysChange with the column added when an unchecked box is checked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("checkbox", { name: "RTKM" }));

    expect(onChange).toHaveBeenCalledWith([...DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS, "rtkm"]);
  });

  it("calls onVisibleColumnKeysChange with the column removed when a checked box is unchecked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("checkbox", { name: "Vehicle No" }));

    expect(onChange).toHaveBeenCalledWith(
      DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS.filter((key) => key !== "vehicle_no"),
    );
  });

  it("selects every column when Select All is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("button", { name: "Select All" }));

    expect(onChange).toHaveBeenCalledWith(EXPORT_COLUMN_KEYS);
  });

  it("clears all columns when Clear All is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ColumnVisibilityPopover visibleColumnKeys={DEFAULT_VISIBLE_ENTRY_COLUMN_KEYS} onVisibleColumnKeysChange={onChange} />,
    );

    await user.click(screen.getByRole("button", { name: "Columns" }));
    await user.click(screen.getByRole("button", { name: "Clear All" }));

    expect(onChange).toHaveBeenCalledWith([]);
  });
});
