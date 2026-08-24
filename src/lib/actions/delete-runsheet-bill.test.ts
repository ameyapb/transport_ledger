import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockRunsheetEq = vi.fn();
const mockRunsheetUpdate = vi.fn(() => ({ eq: mockRunsheetEq }));
const mockSobEq = vi.fn();
const mockSobUpdate = vi.fn(() => ({ eq: mockSobEq }));
const mockFrom = vi.fn((table: string) =>
  table === "runsheet_bills" ? { update: mockRunsheetUpdate } : { update: mockSobUpdate },
);
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("deleteRunsheetBill", () => {
  beforeEach(() => {
    mockRunsheetEq.mockReset();
    mockRunsheetUpdate.mockClear();
    mockSobEq.mockReset();
    mockSobUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a non-admin user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("soft-deletes the bill and cascades to its linked statement_of_bills row for an admin", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockRunsheetUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockRunsheetEq).toHaveBeenCalledWith("id", "bill-1");

    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    expect(mockSobUpdate).toHaveBeenCalledWith(expect.objectContaining({ deleted_at: expect.any(String) }));
    expect(mockSobEq).toHaveBeenCalledWith("linked_runsheet_bill_id", "bill-1");
  });

  it("returns a write-failed error and does not touch statement_of_bills when the bill delete fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: { message: "boom" } });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: false, error: "Could not delete the bill. Please try again." });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it("still returns success when the bill delete succeeds but the SoB cascade fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: { message: "cascade boom" } });
    const { deleteRunsheetBill } = await import("./delete-runsheet-bill");

    const result = await deleteRunsheetBill({ id: "bill-1" });

    expect(result).toEqual({ success: true });
  });
});
