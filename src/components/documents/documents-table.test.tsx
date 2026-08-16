import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { DocumentsTable } from "./documents-table";
import type { DocPartition } from "@/lib/supabase/queries/documents";

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: vi.fn().mockResolvedValue({ success: true, rowId: "new" }) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn().mockResolvedValue({ success: true, columnId: "new" }) }));
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock("@/lib/actions/delete-doc-column", () => ({
  deleteDocColumn: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const dscPartition: DocPartition = {
  id: "p1",
  name: "DSC",
  sortOrder: 1,
  ageColumn: null,
  columns: [
    { id: "c1", key: "srNo", label: "SR", type: "text", sortOrder: 1 },
    { id: "c2", key: "name", label: "Name", type: "text", sortOrder: 2 },
    { id: "c3", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 3 },
  ],
  rows: [
    { id: "r1", values: { srNo: "1", name: "Director A", expiryDate: "2027-01-01" }, ignoreAge: false },
    { id: "r2", values: { srNo: "2", name: "Director B", expiryDate: "2020-01-01" }, ignoreAge: false },
  ],
};

const vehiclePartition: DocPartition = {
  id: "p2",
  name: "Vehicle Documents",
  sortOrder: 2,
  ageColumn: "regDate",
  columns: [
    { id: "c4", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 },
    { id: "c5", key: "regDate", label: "Reg. Date / Age", type: "date", sortOrder: 2 },
  ],
  rows: [{ id: "r3", values: { registrationNo: "MH04KF8754", regDate: "2010-01-01" }, ignoreAge: false }],
};

describe("DocumentsTable", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renders one header column per doc_columns entry, in sort order", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual(["SR", "Name", "Expiry Date"]);
  });

  it("renders one row per doc_rows entry", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getAllByRole("row")).toHaveLength(3); // 1 header + 2 data rows
  });

  it("does not render an Ignore Age column when the partition has no age_column", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByText("Ignore Age")).not.toBeInTheDocument();
  });

  it("renders a pinned Ignore Age column when the partition has an age_column", () => {
    render(<DocumentsTable partition={vehiclePartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByText("Ignore Age")).toBeInTheDocument();
  });

  it("renders every cell as static text, with no inputs, when not editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable={false} isAdmin={false} />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("renders the Add Row and Columns toolbar when editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /add row/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^columns$/i })).toBeInTheDocument();
  });

  it("does not render the toolbar when not editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable={false} isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /add row/i })).not.toBeInTheDocument();
  });

  it("renders a delete-row button per row when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.getAllByRole("button", { name: /^delete (1|2)$/i })).toHaveLength(dscPartition.rows.length);
  });

  it("does not render delete-row buttons when isAdmin is false", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /^delete (1|2)$/i })).not.toBeInTheDocument();
  });

  it("does not render a delete icon in column headers, even when isAdmin is true", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    expect(screen.queryByRole("button", { name: /^delete (sr|name|expiry date)$/i })).not.toBeInTheDocument();
  });

  it("renders a Manage Columns entry inside the Columns popover when isAdmin is true", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin />);

    await user.click(screen.getByRole("button", { name: /^columns$/i }));

    expect(screen.getByRole("button", { name: /manage columns/i })).toBeInTheDocument();
  });

  it("does not render a Manage Columns entry when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /^columns$/i }));

    expect(screen.queryByRole("button", { name: /manage columns/i })).not.toBeInTheDocument();
  });

  it("applies an expired severity stripe to a row with an expired date cell", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const expiredRow = screen.getByDisplayValue("Director B").closest("tr");
    expect(expiredRow?.className).toContain("shadow-[inset_3px_0_0_var(--destructive)]");
  });

  it("does not apply a severity stripe to a row with only ok-status date cells", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const okRow = screen.getByDisplayValue("Director A").closest("tr");
    expect(okRow?.className).not.toContain("shadow-[inset_3px_0_0_var(--destructive)]");
    expect(okRow?.className).not.toContain("shadow-[inset_3px_0_0_var(--warning)]");
  });

  it("shows the formatted vehicle age under the row label for a partition with an age column", () => {
    render(<DocumentsTable partition={vehiclePartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByText(/years?, \d+ months? old|years? old|months? old/)).toBeInTheDocument();
  });

  it("renders a Columns visibility trigger when editable", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /columns/i })).toBeInTheDocument();
  });

  it("hides a column's header and cells after unchecking it in the Columns popover", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /columns/i }));
    await user.click(screen.getByRole("checkbox", { name: "Name" }));

    expect(screen.queryByRole("columnheader", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.queryByText("Director A")).not.toBeInTheDocument();
  });

  it("pins a newly added row to the top of the table and highlights it", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));

    const dataRows = screen.getAllByRole("row").slice(1);
    const topRow = dataRows[0];
    expect(within(topRow).getByRole("textbox", { name: "SR" })).toHaveValue("2");
    expect(topRow.className).toContain("bg-primary/10");
  });

  it("keeps a newly added row pinned to the top and highlighted after one of its cells is saved", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    const highlightedRow = screen.getAllByRole("row")[1];

    const { getByRole } = within(highlightedRow);
    const srInput = getByRole("textbox", { name: "SR" });
    await user.clear(srInput);
    await user.type(srInput, "9");
    await user.tab();

    await vi.waitFor(() => {
      const row = screen.getAllByRole("row")[1];
      expect(row.className).toContain("bg-primary/10");
      expect(within(row).getByRole("textbox", { name: "SR" })).toHaveValue("9");
    });
  });

  it("re-pins the most recently added row above an earlier newly added row", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValueOnce({ success: true, rowId: "r2" }).mockResolvedValueOnce({ success: true, rowId: "r1" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.click(screen.getByRole("button", { name: /add row/i }));

    const dataRows = screen.getAllByRole("row").slice(1);
    expect(within(dataRows[0]).getByRole("textbox", { name: "SR" })).toHaveValue("1");
    expect(within(dataRows[1]).getByRole("textbox", { name: "SR" })).toHaveValue("2");
  });
});
