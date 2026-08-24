import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn((payload: Record<string, unknown>) => {
  void payload;
  return { eq: mockEq };
});
const mockFrom = vi.fn(() => ({ update: mockUpdate }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function buildValidInput() {
  return {
    ioclBillNumber: "IOCL-1",
    date: "2026-08-01",
    vendorCode: "11037928",
    billNo: "",
    supplierName: "SHREE DATTA CARRIERS",
    supplierAddress: "SOME ADDRESS",
    siteLabel: "Koyali Terminal",
    siteAddress: "KOYALI TERMINAL, GUJRAT",
    gstinNa: "Not Applicable",
    gstinNumber: "27AAACI1681G1ZP",
    reverseCharge: "YES" as const,
    placeOfSupply: "Maharashtra",
    periodFrom: "2026-08-01",
    periodTo: "2026-08-31",
    hsnSac: "",
    lineItems: [{ description: "line one", amount: "1000" }],
  };
}

describe("updateRunsheetBill", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects a non-admin/user role without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateRunsheetBill } = await import("./update-runsheet-bill");

    const result = await updateRunsheetBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("updates the runsheet_bills row then the linked statement_of_bills snapshot fields, leaving payment fields untouched", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateRunsheetBill } = await import("./update-runsheet-bill");

    const result = await updateRunsheetBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");

    const sobUpdatePayload = mockUpdate.mock.calls[1][0];
    expect(sobUpdatePayload).toMatchObject({
      to_location: "Koyali Terminal",
      party_name: "SHREE DATTA CARRIERS",
      bill_value: 1000,
    });
    expect(sobUpdatePayload).not.toHaveProperty("payment_status");
    expect(sobUpdatePayload).not.toHaveProperty("amt_received");

    expect(mockEq).toHaveBeenNthCalledWith(1, "id", "bill-1");
    expect(mockEq).toHaveBeenNthCalledWith(2, "linked_runsheet_bill_id", "bill-1");
  });

  it("returns a write-failed error when the runsheet_bills update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValueOnce({ error: { message: "boom" } });
    const { updateRunsheetBill } = await import("./update-runsheet-bill");

    const result = await updateRunsheetBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: false, error: "Could not update the bill. Please try again." });
  });
});
