import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockFrom = vi.fn();
const mockSelect = vi.fn();
const mockEq = vi.fn();
const mockEq2 = vi.fn();
const mockIs = vi.fn();
const mockMaybeSingle = vi.fn();
const mockInsertSelect = vi.fn();
const mockInsertSingle = vi.fn();
const mockInsert = vi.fn();
const mockOrder = vi.fn();
const mockPartitionEq = vi.fn();
const mockPartitionIs = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

function setupDuplicateCheckChain(taken: boolean) {
  mockMaybeSingle.mockResolvedValue({ data: taken ? { id: "existing" } : null, error: null });
  mockIs.mockReturnValue({ maybeSingle: mockMaybeSingle });
  mockEq2.mockReturnValue({ is: mockIs });
  mockEq.mockReturnValue({ eq: mockEq2 });
  mockSelect.mockReturnValue({ eq: mockEq });
}

function setupSortOrderChain(existingColumns: Array<{ sort_order: number }>) {
  mockPartitionIs.mockResolvedValue({ data: existingColumns, error: null });
  mockPartitionEq.mockReturnValue({ is: mockPartitionIs });
  mockOrder.mockReturnValue({ eq: mockPartitionEq });
}

function setupInsertChain(columnId: string | null, error: { message: string } | null) {
  mockInsertSingle.mockResolvedValue({
    data: columnId ? { id: columnId } : null,
    error,
  });
  mockInsertSelect.mockReturnValue({ single: mockInsertSingle });
  mockInsert.mockReturnValue({ select: mockInsertSelect });
}

describe("addDocColumn", () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank label", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "   ", type: "text" });

    expect(result).toEqual({ success: false, error: "Column label cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an invalid type", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "currency" });

    expect(result).toEqual({ success: false, error: "Column type must be text, number, or date." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a label that slugifies to an empty key", async () => {
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "---", type: "text" });

    expect(result).toEqual({
      success: false,
      error: "This label doesn't contain any letters or numbers. Choose a different label.",
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a duplicate key within the same partition", async () => {
    setupDuplicateCheckChain(true);
    mockFrom.mockReturnValue({ select: mockSelect });
    const { addDocColumn } = await import("./add-doc-column");

    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({
      success: false,
      error: 'A column named "Policy No" already exists in this partition.',
    });
  });

  it("computes sort_order as max(existing) + 1 and inserts on success", async () => {
    setupDuplicateCheckChain(false);
    setupSortOrderChain([{ sort_order: 1 }, { sort_order: 3 }]);
    setupInsertChain("new-col-id", null);

    mockFrom.mockReturnValue({
      select: (columns: string) => {
        if (columns === "id") return mockSelect();
        return { eq: mockPartitionEq };
      },
      insert: mockInsert,
    });
    mockSelect.mockReturnValue({ eq: mockEq });

    const { addDocColumn } = await import("./add-doc-column");
    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        partition_id: "p1",
        key: "policyNo",
        label: "Policy No",
        type: "text",
        sort_order: 4,
      }),
    );
    expect(result).toEqual({ success: true, columnId: "new-col-id" });
  });

  it("returns a write-failed error when the insert fails", async () => {
    setupDuplicateCheckChain(false);
    setupSortOrderChain([]);
    setupInsertChain(null, { message: "boom" });

    mockFrom.mockReturnValue({
      select: (columns: string) => {
        if (columns === "id") return mockSelect();
        return { eq: mockPartitionEq };
      },
      insert: mockInsert,
    });
    mockSelect.mockReturnValue({ eq: mockEq });

    const { addDocColumn } = await import("./add-doc-column");
    const result = await addDocColumn({ partitionId: "p1", label: "Policy No", type: "text" });

    expect(result).toEqual({ success: false, error: "Could not add the column. Please try again." });
  });
});
