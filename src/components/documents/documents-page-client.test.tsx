import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DocumentsPageClient } from "./documents-page-client";
import type { DocPartition } from "@/lib/supabase/queries/documents";

vi.mock("@/lib/actions/update-doc-cell", () => ({
  updateDocCellValue: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/update-doc-row-ignore-age", () => ({
  updateDocRowIgnoreAge: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("@/lib/actions/add-doc-partition", () => ({
  addDocPartition: vi.fn().mockResolvedValue({ success: true, partitionId: "new-p" }),
}));
vi.mock("@/lib/actions/add-doc-row", () => ({ addDocRow: vi.fn().mockResolvedValue({ success: true, rowId: "new" }) }));
vi.mock("@/lib/actions/add-doc-column", () => ({ addDocColumn: vi.fn().mockResolvedValue({ success: true, columnId: "new" }) }));
vi.mock("@/lib/actions/delete-doc-row", () => ({ deleteDocRow: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock("@/lib/actions/delete-doc-partition", () => ({
  deleteDocPartition: vi.fn().mockResolvedValue({ success: true }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const partitions: DocPartition[] = [
  {
    id: "p1",
    name: "Vehicle Documents",
    sortOrder: 1,
    ageColumn: "regDate",
    columns: [{ id: "c1", key: "registrationNo", label: "Registration No", type: "text", sortOrder: 1 }],
    rows: [
      { id: "r1", values: { registrationNo: "MH04KF8754" }, ignoreAge: false },
      { id: "r2", values: { registrationNo: "MH04KF9999" }, ignoreAge: false },
    ],
  },
  {
    id: "p2",
    name: "DSC",
    sortOrder: 2,
    ageColumn: null,
    columns: [{ id: "c2", key: "name", label: "Name", type: "text", sortOrder: 1 }],
    rows: [{ id: "r3", values: { name: "Director A" }, ignoreAge: false }],
  },
];

const partitionsWithAlerts: DocPartition[] = [
  {
    id: "p1",
    name: "DSC",
    sortOrder: 1,
    ageColumn: null,
    columns: [
      { id: "c1", key: "name", label: "Name", type: "text", sortOrder: 1 },
      { id: "c2", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 2 },
    ],
    rows: [{ id: "r1", values: { name: "Director A", expiryDate: "2020-01-01" }, ignoreAge: false }],
  },
];

const partitionsWithAlertsInInactiveTab: DocPartition[] = [
  {
    id: "p1",
    name: "Vehicle Documents",
    sortOrder: 1,
    ageColumn: null,
    columns: [{ id: "c1", key: "name", label: "Name", type: "text", sortOrder: 1 }],
    rows: [{ id: "r1", values: { name: "Truck A" }, ignoreAge: false }],
  },
  {
    id: "p2",
    name: "DSC",
    sortOrder: 2,
    ageColumn: null,
    columns: [{ id: "c2", key: "expiryDate", label: "Expiry Date", type: "date", sortOrder: 1 }],
    rows: [{ id: "r2", values: { expiryDate: "2020-01-01" }, ignoreAge: false }],
  },
];

describe("DocumentsPageClient", () => {
  it("renders one tab per partition with a row-count badge", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("tab", { name: /Vehicle Documents/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /DSC/ })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument(); // Vehicle Documents row count
    expect(screen.getByText("1")).toBeInTheDocument(); // DSC row count
  });

  it("defaults to showing the first partition's table", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByText("MH04KF8754")).toBeInTheDocument();
  });

  it("switches the visible table when a different tab is clicked", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("tab", { name: /DSC/ }));

    expect(screen.getByText("Director A")).toBeInTheDocument();
  });

  it("renders the Add Partition control when editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("does not render the Add Partition control when not editable and not admin", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable={false} isAdmin={false} />);

    expect(screen.queryByRole("button", { name: /partition/i })).not.toBeInTheDocument();
  });

  it("renders the status summary strip with counts across all partitions", () => {
    render(<DocumentsPageClient partitions={partitionsWithAlerts} warnDays={30} editable isAdmin={false} />);

    expect(screen.getAllByText("Expired").length).toBeGreaterThan(0);
    expect(screen.getByText("Current, no action needed")).toBeInTheDocument();
  });

  it("keeps the status summary counting every partition, not just the active tab", () => {
    render(
      <DocumentsPageClient partitions={partitionsWithAlertsInInactiveTab} warnDays={30} editable isAdmin={false} />,
    );

    // Vehicle Documents (the default active tab) has zero alerts on its own,
    // but the DSC partition's expired row must still be reflected in the page-level summary.
    const expiredTile = screen.getByText("Expired").parentElement;
    expect(expiredTile).not.toBeNull();
    expect(within(expiredTile as HTMLElement).getByText("1")).toBeInTheDocument();
  });

  it("shows an expired count on the rail item for a partition with an expired row", () => {
    render(<DocumentsPageClient partitions={partitionsWithAlerts} warnDays={30} editable isAdmin={false} />);

    expect(screen.getByText("1 expired")).toBeInTheDocument();
  });

  it("does not render a delete icon on rail items, even when isAdmin is true", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    expect(screen.queryByRole("button", { name: /delete vehicle documents/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /delete dsc/i })).not.toBeInTheDocument();
  });

  it("renders the partitions trigger when isAdmin is true, even if not editable", () => {
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable={false} isAdmin />);

    expect(screen.getByRole("button", { name: /partition/i })).toBeInTheDocument();
  });

  it("does not render the Manage Partitions action when isAdmin is false", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin={false} />);

    await user.click(screen.getByRole("button", { name: /partition/i }));

    expect(screen.queryByRole("button", { name: /manage partitions/i })).not.toBeInTheDocument();
  });

  it("opens the Manage Partitions dialog listing every partition by name", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));

    expect(screen.getByText("Manage partitions")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete vehicle documents/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /delete dsc/i })).toBeInTheDocument();
  });

  it("reassigns the active tab to the first remaining partition after deleting the currently active one", async () => {
    const user = userEvent.setup();
    render(<DocumentsPageClient partitions={partitions} warnDays={30} editable isAdmin />);

    // "Vehicle Documents" (partitions[0]) is active by default (see "defaults to showing the first partition's table").
    await user.click(screen.getByRole("button", { name: /partition/i }));
    await user.click(screen.getByRole("button", { name: /manage partitions/i }));
    await user.click(screen.getByRole("button", { name: /delete vehicle documents/i }));
    await user.click(screen.getByRole("button", { name: /^delete$/i }));

    expect(await screen.findByText("Director A")).toBeInTheDocument();
  });
});
