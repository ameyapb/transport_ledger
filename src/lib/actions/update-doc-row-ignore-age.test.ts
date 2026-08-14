import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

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

describe("updateDocRowIgnoreAge", () => {
  beforeEach(() => {
    mockFrom.mockClear();
    mockUpdate.mockClear();
    mockEq.mockReset();
    mockGetCurrentProfile.mockReset();
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("updates ignore_age on success", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: true });

    expect(mockFrom).toHaveBeenCalledWith("doc_rows");
    expect(mockUpdate).toHaveBeenCalledWith({ ignore_age: true });
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
    expect(result).toEqual({ success: true });
  });

  it("returns a write-failed error when the update errors", async () => {
    mockEq.mockResolvedValue({ error: { message: "boom", code: "XX000" } });
    const { updateDocRowIgnoreAge } = await import("./update-doc-row-ignore-age");

    const result = await updateDocRowIgnoreAge({ rowId: "row-1", ignoreAge: false });

    expect(result).toEqual({ success: false, error: "Could not save the value. Please try again." });
  });
});
