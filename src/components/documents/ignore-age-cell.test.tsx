import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { IgnoreAgeCell } from "./ignore-age-cell";
import type { DocRow } from "@/lib/supabase/queries/documents";

const mockUpdateDocRowIgnoreAge = vi.fn();
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: (...args: unknown[]) => mockUpdateDocRowIgnoreAge(...args),
}));

function buildRow(ignoreAge: boolean): DocRow {
  return { id: "row-1", values: {}, ignoreAge };
}

describe("IgnoreAgeCell", () => {
  beforeEach(() => {
    mockUpdateDocRowIgnoreAge.mockReset();
    mockUpdateDocRowIgnoreAge.mockResolvedValue({ success: true });
  });

  it("renders checked when the row's ignoreAge is true", () => {
    render(<IgnoreAgeCell row={buildRow(true)} editable isRowEditing />);
    expect(screen.getByRole("checkbox")).toBeChecked();
  });

  it("renders unchecked when the row's ignoreAge is false", () => {
    render(<IgnoreAgeCell row={buildRow(false)} editable isRowEditing />);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });

  it("saves immediately on toggle, no debounce", async () => {
    const user = userEvent.setup();
    render(<IgnoreAgeCell row={buildRow(false)} editable isRowEditing />);

    await user.click(screen.getByRole("checkbox"));

    expect(mockUpdateDocRowIgnoreAge).toHaveBeenCalledWith({ rowId: "row-1", ignoreAge: true });
  });

  it("renders no interactive checkbox when not editable", () => {
    render(<IgnoreAgeCell row={buildRow(true)} editable={false} isRowEditing={false} />);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("renders a disabled checkbox reflecting the current value when isRowEditing is false", () => {
    render(<IgnoreAgeCell row={buildRow(true)} editable isRowEditing={false} />);

    const checkbox = screen.getByRole("checkbox", { name: "Ignore Age" });
    expect(checkbox).toBeDisabled();
    expect(checkbox).toBeChecked();
  });

  it("renders an interactive checkbox when isRowEditing is true", () => {
    render(<IgnoreAgeCell row={buildRow(false)} editable isRowEditing />);

    expect(screen.getByRole("checkbox", { name: "Ignore Age" })).toBeEnabled();
  });
});
