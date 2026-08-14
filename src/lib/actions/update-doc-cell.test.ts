import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockRpc = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ rpc: mockRpc })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("updateDocCellValue", () => {
  beforeEach(() => {
    mockRpc.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("calls the RPC with the row id, key, and value on success", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRpc.mockResolvedValue({ error: null });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(mockRpc).toHaveBeenCalledWith("set_doc_row_value", {
      p_row_id: "row-1",
      p_key: "fitness",
      p_value: "2027-01-01",
    });
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the RPC call errors", async () => {
    mockRpc.mockResolvedValue({ error: { message: "boom", code: "XX000" } });
    const { updateDocCellValue } = await import("./update-doc-cell");

    const result = await updateDocCellValue({ rowId: "row-1", columnKey: "fitness", value: "2027-01-01" });

    expect(result).toEqual({ success: false, error: "Could not save the value. Please try again." });
  });
});
