import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockSobInsertResult = vi.fn();

const mockInsert = vi.fn((payload: Record<string, unknown> | Record<string, unknown>[]) => {
  if (Array.isArray(payload)) {
    return mockSobInsertResult();
  }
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
    billNo: "TB-1",
    date: "2026-08-01",
    vendorCode: "11037928",
    supplierName: "SHREE DATTA CARRIERS",
    supplierAddress: "SOME ADDRESS",
    siteLabel: "Koyali Terminal",
    siteAddress: "KOYALI TERMINAL, GUJRAT",
    placeOfSupply: "Maharashtra",
    gstinNa: "Not Applicable",
    gstinNumber: "27AAACI1681G1ZP",
    reverseCharge: "YES" as const,
    periodFrom: "2026-08-01",
    periodTo: "2026-08-31",
    hsnSac: "9965",
    lineItems: [
      {
        id: "line-1",
        challanNo: "CH-1002",
        tankerNo: "MH04AB1234",
        date: "2026-08-05",
        from: "IOCL TROMBAY",
        destination: "PUNE",
        lrNo: "LR-1",
        quantity: "12",
        tollAmount: "500",
      },
    ],
    ...overrides,
  };
}

describe("saveTollBill", () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockSelect.mockClear();
    mockSobInsertResult.mockReset();
    mockSobInsertResult.mockResolvedValue({ error: null });
    mockInsert.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when Bill No. is blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    const { saveTollBill } = await import("./save-toll-bill");

    const result = await saveTollBill(buildValidInput({ billNo: "" }));

    expect(result).toEqual({ success: false, error: "Enter Bill No." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects a non-admin/user role without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { saveTollBill } = await import("./save-toll-bill");

    const result = await saveTollBill(buildValidInput());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("inserts the toll bill then one linked statement_of_bills row per line item", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValueOnce({ data: { id: "bill-1" }, error: null });
    const { saveTollBill } = await import("./save-toll-bill");

    const result = await saveTollBill(
      buildValidInput({
        lineItems: [
          { id: "a", challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: "10", tollAmount: "500" },
          { id: "b", challanNo: "", tankerNo: "T2", date: "2026-08-02", from: "F2", destination: "D2", lrNo: "L2", quantity: "20", tollAmount: "700" },
        ],
      }),
    );

    expect(result).toEqual({ success: true, id: "bill-1" });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "toll_bills");
    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");

    const sobInsertPayload = mockInsert.mock.calls[1][0] as Record<string, unknown>[];
    expect(sobInsertPayload).toHaveLength(2);
    expect(sobInsertPayload[0]).toMatchObject({
      tanker_no: "T1",
      from_location: "F1",
      to_location: "D1",
      product: "TOLL",
      bill_value: 500,
      payment_details: "Challan CH-1",
      linked_bill_id: "bill-1",
      linked_bill_type: "toll",
      source_line_item_id: "a",
    });
    expect(sobInsertPayload[1]).toMatchObject({
      payment_details: "Challan ",
      source_line_item_id: "b",
    });
  });

  it("returns a write-failed error when the toll_bills insert fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValueOnce({ data: null, error: { message: "boom" } });
    const { saveTollBill } = await import("./save-toll-bill");

    const result = await saveTollBill(buildValidInput());

    expect(result).toEqual({ success: false, error: "Could not save the bill. Please try again." });
  });

  it("returns a write-failed error when the statement_of_bills insert fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValueOnce({ data: { id: "bill-1" }, error: null });
    mockSobInsertResult.mockResolvedValue({ error: { message: "boom" } });
    const { saveTollBill } = await import("./save-toll-bill");

    const result = await saveTollBill(buildValidInput());

    expect(result).toEqual({ success: false, error: "Could not save the bill. Please try again." });
  });
});
