import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

const mockBillUpdateEq = vi.fn();
const mockBillUpdate = vi.fn(() => ({ eq: mockBillUpdateEq }));

const mockFetchIs = vi.fn();
const mockFetchEq = vi.fn(() => ({ is: mockFetchIs }));
const mockFetchSelect = vi.fn(() => ({ eq: mockFetchEq }));

const mockSobUpdateEq = vi.fn();
const mockSobUpdateIn = vi.fn();
const mockSobUpdate = vi.fn((payload: Record<string, unknown>) => {
  void payload;
  return { eq: mockSobUpdateEq, in: mockSobUpdateIn };
});

const mockSobInsertResult = vi.fn();

const mockFrom = vi.fn((table: string) => {
  if (table === "toll_bills") {
    return { update: mockBillUpdate };
  }
  return {
    select: mockFetchSelect,
    update: mockSobUpdate,
    insert: (payload: Record<string, unknown>[]) => {
      void payload;
      return mockSobInsertResult();
    },
  };
});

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
      { id: "a", challanNo: "CH-1", tankerNo: "T1", date: "2026-08-01", from: "F1", destination: "D1", lrNo: "L1", quantity: "10", tollAmount: "500" },
      { id: "c", challanNo: "CH-3", tankerNo: "T3", date: "2026-08-03", from: "F3", destination: "D3", lrNo: "L3", quantity: "30", tollAmount: "900" },
    ],
    ...overrides,
  };
}

describe("updateTollBill", () => {
  beforeEach(() => {
    mockBillUpdateEq.mockReset();
    mockBillUpdate.mockClear();
    mockFetchIs.mockReset();
    mockFetchEq.mockClear();
    mockFetchSelect.mockClear();
    mockSobUpdateEq.mockReset();
    mockSobUpdateIn.mockReset();
    mockSobUpdate.mockClear();
    mockSobInsertResult.mockReset();
    mockSobInsertResult.mockResolvedValue({ error: null });
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects a non-admin/user role without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateTollBill } = await import("./update-toll-bill");

    const result = await updateTollBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("keeps a matched line item's SoB row updated in place, inserts a new one, and soft-deletes the removed one", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockBillUpdateEq.mockResolvedValue({ error: null });
    mockFetchIs.mockResolvedValue({
      data: [
        { id: "sob-a", source_line_item_id: "a" },
        { id: "sob-b", source_line_item_id: "b" },
      ],
      error: null,
    });
    mockSobUpdateEq.mockResolvedValue({ error: null });
    mockSobUpdateIn.mockResolvedValue({ error: null });

    const { updateTollBill } = await import("./update-toll-bill");
    const result = await updateTollBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: true });

    expect(mockSobUpdateIn).toHaveBeenCalledWith("id", ["sob-b"]);

    const snapshotUpdateCall = mockSobUpdate.mock.calls.find(
      (call) => !("deleted_at" in (call[0] as Record<string, unknown>)),
    );
    const updatePayload = snapshotUpdateCall?.[0] as Record<string, unknown>;
    expect(updatePayload).toMatchObject({ tanker_no: "T1", bill_value: 500, payment_details: "Challan CH-1" });
    expect(updatePayload).not.toHaveProperty("payment_status");
    expect(updatePayload).not.toHaveProperty("amt_received");
    expect(mockSobUpdateEq).toHaveBeenCalledWith("id", "sob-a");
  });

  it("never touches statement_of_bills payment fields on the updated row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockBillUpdateEq.mockResolvedValue({ error: null });
    mockFetchIs.mockResolvedValue({ data: [{ id: "sob-a", source_line_item_id: "a" }], error: null });
    mockSobUpdateEq.mockResolvedValue({ error: null });

    const { updateTollBill } = await import("./update-toll-bill");
    await updateTollBill("bill-1", buildValidInput());

    const updateCalls = mockSobUpdate.mock.calls as Array<[Record<string, unknown>]>;
    for (const [payload] of updateCalls) {
      expect(payload).not.toHaveProperty("payment_status");
      expect(payload).not.toHaveProperty("amt_received");
    }
  });

  it("returns a write-failed error when the toll_bills update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockBillUpdateEq.mockResolvedValue({ error: { message: "boom" } });

    const { updateTollBill } = await import("./update-toll-bill");
    const result = await updateTollBill("bill-1", buildValidInput());

    expect(result).toEqual({ success: false, error: "Could not update the bill. Please try again." });
  });
});
