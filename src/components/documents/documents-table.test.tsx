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

  it("renders every row as static text, no inputs, before any row is clicked", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("enters edit mode for a row when its data cell is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Director A");
  });

  it("only one row is in edit mode at a time", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));
    await user.click(screen.getByText("Director B"));

    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Director B");
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("exits edit mode when Escape is pressed", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByText("Director A"));
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("does not enter edit mode when the Ignore Age checkbox is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={vehiclePartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("checkbox", { name: "Ignore Age" }));

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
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

    const expiredRow = screen.getByText("Director B").closest("tr");
    expect(expiredRow?.className).toContain("shadow-[inset_3px_0_0_var(--destructive)]");
  });

  it("does not apply a severity stripe to a row with only ok-status date cells", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const okRow = screen.getByText("Director A").closest("tr");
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

  it("pins a newly added row to the top of the table and highlights it after dialog submit", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "9");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(dataRows[0].className).toContain("bg-primary/10");
    });
  });

  it("re-pins the most recently added row above an earlier newly added row", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValueOnce({ success: true, rowId: "r2" }).mockResolvedValueOnce({ success: true, rowId: "r1" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.click(screen.getByRole("button", { name: /^add row$/i }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(within(dataRows[0]).getByText("1")).toBeInTheDocument();
      expect(within(dataRows[1]).getByText("2")).toBeInTheDocument();
    });
  });

  it("keeps a newly added row pinned to the top and highlighted after entering and leaving edit mode", async () => {
    const { addDocRow } = await import("@/lib/actions/add-doc-row");
    vi.mocked(addDocRow).mockResolvedValue({ success: true, rowId: "r2" });
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /add row/i }));
    await user.type(screen.getByRole("textbox", { name: "SR" }), "9");
    await user.click(screen.getByRole("button", { name: /^add row$/i }));

    await vi.waitFor(() => {
      const dataRows = screen.getAllByRole("row").slice(1);
      expect(dataRows[0].className).toContain("bg-primary/10");
    });

    const pinnedRow = screen.getAllByRole("row").slice(1)[0];
    await user.click(pinnedRow);
    await user.keyboard("{Escape}");

    const rowAfterEdit = screen.getAllByRole("row").slice(1)[0];
    expect(rowAfterEdit.className).toContain("bg-primary/10");
  });

  it("renders status filter chips above the table", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /^all/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /expired/i })).toBeInTheDocument();
  });

  it("filters rows to only Expired-severity rows when the Expired chip is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /expired/i }));

    expect(screen.getByText("Director B")).toBeInTheDocument();
    expect(screen.queryByText("Director A")).not.toBeInTheDocument();
  });

  it("shows all rows again when the All chip is clicked after filtering", async () => {
    const user = userEvent.setup();
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /expired/i }));
    await user.click(screen.getByRole("button", { name: /^all/i }));

    expect(screen.getByText("Director A")).toBeInTheDocument();
    expect(screen.getByText("Director B")).toBeInTheDocument();
  });

  it("applies sticky positioning to the identity column header", () => {
    render(<DocumentsTable partition={dscPartition} warnDays={30} editable isAdmin={false} />);

    const headers = screen.getAllByRole("columnheader");
    const identityHeader = headers.find((header) => header.textContent === "SR");
    expect(identityHeader?.className).toContain("sticky");
    expect(identityHeader?.className).toContain("left-0");
  });
});
