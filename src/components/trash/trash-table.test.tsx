import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TrashTable } from "./trash-table";

const mockRestoreTrashItem = vi.fn();
const mockPurgeTrashItem = vi.fn();
vi.mock("@/lib/actions/restore-trash-item", () => ({ restoreTrashItem: (...args: unknown[]) => mockRestoreTrashItem(...args) }));
vi.mock("@/lib/actions/purge-trash-item", () => ({ purgeTrashItem: (...args: unknown[]) => mockPurgeTrashItem(...args) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const ITEMS = [
  { id: "s1", source: "shipment" as const, deletedAt: "2026-08-20T00:00:00Z", title: "SH1", subtitle: "2026-08-01", partitionId: null },
  { id: "d1", source: "doc" as const, deletedAt: "2026-08-19T00:00:00Z", title: "MH46CU0071", subtitle: "Vehicle Documents", partitionId: "p1" },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TrashTable", () => {
  it("renders every item with its source label", () => {
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={true} />);

    expect(screen.getByText("SH1")).toBeInTheDocument();
    expect(screen.getByText("MH46CU0071")).toBeInTheDocument();
    expect(screen.getByText("Entry")).toBeInTheDocument();
    expect(screen.getByText("Document")).toBeInTheDocument();
  });

  it("hides Restore/Delete Permanently actions when canManageTrash is false", () => {
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={false} />);

    expect(screen.queryByRole("button", { name: /restore sh1/i })).not.toBeInTheDocument();
  });

  it("calls restoreTrashItem when Restore is clicked", async () => {
    mockRestoreTrashItem.mockResolvedValue({ success: true });
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={vi.fn()} canManageTrash={true} />);

    fireEvent.click(screen.getByRole("button", { name: /restore sh1/i }));

    await waitFor(() => expect(mockRestoreTrashItem).toHaveBeenCalledWith({ id: "s1", source: "shipment" }));
  });

  it("toggles row selection via checkbox", () => {
    const onSelectionChange = vi.fn();
    render(<TrashTable items={ITEMS} selectedIds={new Set()} onSelectionChange={onSelectionChange} canManageTrash={true} />);

    fireEvent.click(screen.getAllByRole("checkbox")[0]);

    expect(onSelectionChange).toHaveBeenCalledWith(new Set(["s1"]));
  });
});
