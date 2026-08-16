import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockPartitionSingle = vi.fn();
const mockPartitionSelect = vi.fn(() => ({ single: mockPartitionSingle }));
const mockPartitionInsert = vi.fn(() => ({ select: mockPartitionSelect }));

const mockSiblingIs = vi.fn();
const mockSiblingSelect = vi.fn(() => ({ is: mockSiblingIs }));

const mockColumnInsert = vi.fn();

const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("addDocPartition", () => {
  beforeEach(() => {
    mockPartitionSingle.mockReset();
    mockSiblingIs.mockReset();
    mockColumnInsert.mockReset();
    mockFrom.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });

    mockFrom.mockImplementation((table: string) => {
      if (table === "doc_partitions") {
        return { select: mockSiblingSelect, insert: mockPartitionInsert };
      }
      if (table === "doc_columns") {
        return { insert: mockColumnInsert };
      }
      throw new Error(`unexpected table ${table}`);
    });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addDocPartition } = await import("./add-doc-partition");

    const result = await addDocPartition({ name: "New Partition" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank name", async () => {
    const { addDocPartition } = await import("./add-doc-partition");

    const result = await addDocPartition({ name: "   " });

    expect(result).toEqual({ success: false, error: "Partition name cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("creates the partition and its default Name column on success", async () => {
    mockSiblingIs.mockResolvedValue({ data: [{ sort_order: 0 }, { sort_order: 2 }], error: null });
    mockPartitionSingle.mockResolvedValue({ data: { id: "new-partition-id" }, error: null });
    mockColumnInsert.mockResolvedValue({ error: null });

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(mockPartitionInsert).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Fixed Deposits", sort_order: 3, age_column: null }),
    );
    expect(mockColumnInsert).toHaveBeenCalledWith({
      partition_id: "new-partition-id",
      key: "name",
      label: "Name",
      type: "text",
      sort_order: 0,
    });
    expect(result).toEqual({ success: true, partitionId: "new-partition-id" });
  });

  it("returns a write-failed error when the partition insert fails", async () => {
    mockSiblingIs.mockResolvedValue({ data: [], error: null });
    mockPartitionSingle.mockResolvedValue({ data: null, error: { message: "boom" } });

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(result).toEqual({ success: false, error: "Could not add the partition. Please try again." });
    expect(mockColumnInsert).not.toHaveBeenCalled();
  });

  it("still returns success if the partition insert succeeds but the default column insert fails, logging the partial state", async () => {
    mockSiblingIs.mockResolvedValue({ data: [], error: null });
    mockPartitionSingle.mockResolvedValue({ data: { id: "new-partition-id" }, error: null });
    mockColumnInsert.mockResolvedValue({ error: { message: "column boom" } });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { addDocPartition } = await import("./add-doc-partition");
    const result = await addDocPartition({ name: "Fixed Deposits" });

    expect(result).toEqual({ success: true, partitionId: "new-partition-id" });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
