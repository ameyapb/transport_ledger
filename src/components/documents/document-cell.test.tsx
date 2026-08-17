import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentCell } from "./document-cell";
import type { DocColumn, DocRow } from "@/lib/supabase/queries/documents";

const mockUpdateDocCellValue = vi.fn();
vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: (...args: unknown[]) => mockUpdateDocCellValue(...args),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const dateColumn: DocColumn = { id: "c1", key: "fitness", label: "Fitness", type: "date", sortOrder: 1 };
const ageColumn: DocColumn = { id: "c2", key: "regDate", label: "Reg. Date", type: "date", sortOrder: 1 };
const textColumn: DocColumn = { id: "c3", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 };

function buildRow(values: Record<string, string>, ignoreAge = false): DocRow {
  return { id: "row-1", values, ignoreAge };
}

describe("DocumentCell", () => {
  beforeEach(() => {
    mockUpdateDocCellValue.mockReset();
    mockUpdateDocCellValue.mockResolvedValue({ success: true });
  });

  it("shows an Expired badge for a past date on a plain date column", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2020-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("shows no status badge for a date well outside the warning window", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2099-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByText("Expired")).not.toBeInTheDocument();
    expect(screen.queryByText("Warning")).not.toBeInTheDocument();
  });

  it("uses the vehicle-age badge, not the plain-expiry badge, on the age column", () => {
    render(
      <DocumentCell
        row={buildRow({ regDate: "2010-01-01" }, false)}
        column={ageColumn}
        isAgeColumn
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("shows no badge on the age column when ignoreAge is true, even for a very old date", () => {
    render(
      <DocumentCell
        row={buildRow({ regDate: "2000-01-01" }, true)}
        column={ageColumn}
        isAgeColumn
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByText("Expired")).not.toBeInTheDocument();
  });

  it("renders a plain input with no badge for a text column", () => {
    render(
      <DocumentCell
        row={buildRow({ registrationNo: "MH04KF8754" })}
        column={textColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.getByDisplayValue("MH04KF8754")).toBeInTheDocument();
  });

  it("renders static text with no input when not editable", () => {
    render(
      <DocumentCell
        row={buildRow({ registrationNo: "MH04KF8754" })}
        column={textColumn}
        isAgeColumn={false}
        warnDays={30}
        editable={false}
        isRowEditing={false}
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
  });

  it("saves the new value once a date input changes", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    const input = screen.getByLabelText("Fitness");
    fireEvent.change(input, { target: { value: "2027-01-01" } });

    expect(mockUpdateDocCellValue).toHaveBeenCalledWith({
      rowId: "row-1",
      columnKey: "fitness",
      value: "2027-01-01",
    });
  });

  it("shows a Saved indicator after a date cell autosave completes", async () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    const input = screen.getByLabelText("Fitness");
    fireEvent.change(input, { target: { value: "2027-01-01" } });

    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });

  it("renders plain text with a status badge, no input, when isRowEditing is false", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2020-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable
        isRowEditing={false}
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("2020-01-01")).toBeInTheDocument();
    expect(screen.getByText("Expired")).toBeInTheDocument();
  });

  it("renders static text with no input regardless of isRowEditing when editable is false", () => {
    render(
      <DocumentCell
        row={buildRow({ fitness: "2020-01-01" })}
        column={dateColumn}
        isAgeColumn={false}
        warnDays={30}
        editable={false}
        isRowEditing
        rowLabel="MH04KF8754"
      />,
    );

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
