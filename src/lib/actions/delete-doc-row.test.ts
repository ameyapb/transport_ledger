import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteDocRow", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
  });

  it("rejects a 'user' role (non-admin) without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the row for an admin", async () => {
    mockEq.mockResolvedValue({ error: null });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteDocRow } = await import("./delete-doc-row");

    const result = await deleteDocRow({ rowId: "row-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the row. Please try again." });
  });
});
