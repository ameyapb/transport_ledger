import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn((payload: Record<string, unknown>) => {
  void payload;
  return { select: mockSelect };
});
const mockFrom = vi.fn(() => ({ insert: mockInsert }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function buildValidInput(overrides: Partial<Record<string, unknown>> = {}) {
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
    lineItems: [{ description: "Koyali Terminal Transport  BILL for the period of  01.08.2026 TO 31.08.2026", amount: "1000" }],
    ...overrides,
  };
}

describe("saveRunsheetBill", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockSelect.mockClear();
    mockInsert.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when neither IOCL Bill Number nor Bill No. is present", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput({ ioclBillNumber: "", billNo: "" }));

    expect(result).toEqual({ success: false, error: "Enter IOCL Bill Number or Bill No." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects when supplier name is blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput({ supplierName: "  " }));

    expect(result).toEqual({ success: false, error: "Supplier Name is required." });
  });

  it("rejects when there is no line item with a description and non-zero amount", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput({ lineItems: [{ description: "", amount: "0" }] }));

    expect(result).toEqual({ success: false, error: "Add at least one line item with a description and a non-zero amount." });
  });

  it("rejects a non-admin/user role without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts the runsheet bill then exactly one linked statement_of_bills row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle
      .mockResolvedValueOnce({ data: { id: "bill-1" }, error: null })
      .mockResolvedValueOnce({ data: { id: "sob-1" }, error: null });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput());

    expect(result).toEqual({ success: true, id: "bill-1" });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    const sobInsertPayload = mockInsert.mock.calls[1][0];
    expect(sobInsertPayload).toMatchObject({
      to_location: "Koyali Terminal",
      party_name: "SHREE DATTA CARRIERS",
      bill_value: 1000,
      linked_bill_id: "bill-1",
      linked_bill_type: "runsheet",
      tanker_no: null,
      from_location: null,
      product: null,
    });
  });

  it("returns a write-failed error when the runsheet_bills insert fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const { saveRunsheetBill } = await import("./save-runsheet-bill");

    const result = await saveRunsheetBill(buildValidInput());

    expect(result).toEqual({ success: false, error: "Could not save the bill. Please try again." });
  });
});
