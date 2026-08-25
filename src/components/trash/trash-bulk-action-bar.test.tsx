import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { TrashBulkActionBar } from "./trash-bulk-action-bar";

const mockRestoreTrashItems = vi.fn();
const mockPurgeTrashItems = vi.fn();
vi.mock("@/lib/actions/restore-trash-item", () => ({ restoreTrashItems: (...args: unknown[]) => mockRestoreTrashItems(...args) }));
vi.mock("@/lib/actions/purge-trash-item", () => ({ purgeTrashItems: (...args: unknown[]) => mockPurgeTrashItems(...args) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SELECTED = [
  { id: "s1", source: "shipment" as const, deletedAt: "2026-08-20T00:00:00Z", title: "SH1", subtitle: null, partitionId: null },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TrashBulkActionBar", () => {
  it("renders nothing when nothing is selected", () => {
    const { container } = render(<TrashBulkActionBar selectedItems={[]} onCleared={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the selection count and restores selected items", async () => {
    mockRestoreTrashItems.mockResolvedValue({ success: true });
    const onCleared = vi.fn();
    render(<TrashBulkActionBar selectedItems={SELECTED} onCleared={onCleared} />);

    expect(screen.getByText("1 selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /restore selected/i }));

    await waitFor(() => expect(mockRestoreTrashItems).toHaveBeenCalledWith([{ id: "s1", source: "shipment" }]));
    await waitFor(() => expect(onCleared).toHaveBeenCalled());
  });

  it("opens a confirm dialog before bulk-purging", async () => {
    mockPurgeTrashItems.mockResolvedValue({ success: true });
    render(<TrashBulkActionBar selectedItems={SELECTED} onCleared={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: /delete permanently selected/i }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(mockPurgeTrashItems).toHaveBeenCalledWith([{ id: "s1", source: "shipment" }]));
  });
});
