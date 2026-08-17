import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelect }));
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("addDocRow", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockSelect.mockClear();
    mockInsert.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: {} });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a row with the given values for the given partition on success", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-row-id" }, error: null });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: { srNo: "1", name: "Director A" } });

    expect(mockInsert).toHaveBeenCalledWith({ partition_id: "p1", values: { srNo: "1", name: "Director A" } });
    expect(result).toEqual({ success: true, rowId: "new-row-id" });
  });

  it("inserts a row with empty values when no fields were filled in", async () => {
    mockSingle.mockResolvedValue({ data: { id: "new-row-id" }, error: null });
    const { addDocRow } = await import("./add-doc-row");

    await addDocRow({ partitionId: "p1", values: {} });

    expect(mockInsert).toHaveBeenCalledWith({ partition_id: "p1", values: {} });
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addDocRow } = await import("./add-doc-row");

    const result = await addDocRow({ partitionId: "p1", values: {} });

    expect(result).toEqual({ success: false, error: "Could not add the row. Please try again." });
  });
});
