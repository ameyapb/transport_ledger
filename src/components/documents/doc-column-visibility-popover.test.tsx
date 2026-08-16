import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocColumnVisibilityPopover } from "./doc-column-visibility-popover";
import type { DocColumn } from "@/lib/supabase/queries/documents";

const columns: DocColumn[] = [
  { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
  { id: "c2", key: "name", label: "Name", type: "text", sortOrder: 2 },
  { id: "c3", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 3 },
];

describe("DocColumnVisibilityPopover", () => {
  it("renders a Columns trigger button", () => {
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });

  it("lists every column with a checked checkbox when all are visible", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.getByRole("checkbox", { name: "SR" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Name" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Expiry Date" })).toBeChecked();
  });

  it("unchecking a column calls onVisibleColumnKeysChange without that key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate"]);
  });

  it("checking a hidden column calls onVisibleColumnKeysChange with that key added", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "expiryDate"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "expiryDate", "name"]);
  });

  it("Select all calls onVisibleColumnKeysChange with every column key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo"]}
        onVisibleColumnKeysChange={onChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("button", { name: /select all/i }));

    expect(onChange).toHaveBeenCalledWith(["srNo", "name", "expiryDate"]);
  });

  it("does not render a Clear all control", async () => {
    const user = userEvent.setup();
    render(
      <DocColumnVisibilityPopover
        partitionId="p1"
        columns={columns}
        visibleColumnKeys={["srNo", "name", "expiryDate"]}
        onVisibleColumnKeysChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /columns/i }));

    expect(screen.queryByRole("button", { name: /clear all/i })).not.toBeInTheDocument();
  });
});
