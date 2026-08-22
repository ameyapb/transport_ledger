import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn(() => ({ select: mockSelect }));
const mockFrom = vi.fn(() => ({ insert: mockInsert }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("addBillOptionPoolValue", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockSelect.mockClear();
    mockInsert.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects an unauthenticated caller without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    const result = await addBillOptionPoolValue("supplier", "ACME CARRIERS");

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role caller without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    const result = await addBillOptionPoolValue("supplier", "ACME CARRIERS");

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a blank label without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    const result = await addBillOptionPoolValue("supplier", "   ");

    expect(result).toEqual({ success: false, error: "Value cannot be blank." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts a trimmed value with metadata for an admin/user caller", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValue({ data: { id: "pool-1" }, error: null });
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    const result = await addBillOptionPoolValue("site", "  New Site  ", { address: "1 MAIN ST", hsnSac: "3236" });

    expect(result).toEqual({ success: true, id: "pool-1" });
    expect(mockFrom).toHaveBeenCalledWith("bill_option_pools");
    expect(mockInsert).toHaveBeenCalledWith({
      pool_type: "site",
      label: "New Site",
      metadata: { address: "1 MAIN ST", hsnSac: "3236" },
    });
  });

  it("defaults metadata to {} when omitted", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockSingle.mockResolvedValue({ data: { id: "pool-2" }, error: null });
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    await addBillOptionPoolValue("vendor_code", "12345678");

    expect(mockInsert).toHaveBeenCalledWith({ pool_type: "vendor_code", label: "12345678", metadata: {} });
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addBillOptionPoolValue } = await import("./add-bill-option-pool-value");

    const result = await addBillOptionPoolValue("gstin", "27AAACI1681G1ZP");

    expect(result).toEqual({ success: false, error: "Could not save the new value. Please try again." });
  });
});
