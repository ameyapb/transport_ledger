import { describe, expect, it, vi, beforeEach } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";
import type { StatementOfBillColumnKey } from "@/lib/constants/statement-of-bills-columns";

const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({ single: mockSingle }));
const mockInsert = vi.fn((payload: Record<string, string | number | null>) => {
  void payload;
  return { select: mockSelect };
});
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

const mockGetCurrentProfile = vi.fn();
vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

function blankValues(): Record<StatementOfBillColumnKey, string> {
  return {
    pmt_status: "", bill_no: "", bill_date: "", loading_date: "", lr_runsheet_no: "",
    tanker_no: "", from_location: "", to_location: "", product: "", party_name: "",
    loaded_qty: "", unloaded_qty: "", shortage_qty: "", rate_rs: "", bill_value: "",
    detention_charges: "", advance: "", advance_details: "", tds_amt: "", shortage_amt: "",
    commission_amt: "", amount_diff: "", amt_received: "", payment_status: "", payment_details: "",
  };
}

describe("addStatementOfBillRow", () => {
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
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("allows an admin to insert a row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: true, rowId: "row-9" });
  });

  it("inserts text, number, and date fields with both linked bill FKs explicitly null", async () => {
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    await addStatementOfBillRow({
      ...blankValues(),
      bill_no: "IOCL-100",
      bill_date: "2026-01-10",
      tanker_no: "MH-01-AB-1234",
      loaded_qty: "100",
      bill_value: "5000",
    });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        bill_no: "IOCL-100",
        bill_date: "2026-01-10",
        tanker_no: "MH-01-AB-1234",
        loaded_qty: 100,
        bill_value: 5000,
        linked_runsheet_bill_id: null,
        linked_toll_bill_id: null,
      }),
    );
  });

  it("maps empty strings to null for every column", async () => {
    mockSingle.mockResolvedValue({ data: { id: "row-9" }, error: null });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    await addStatementOfBillRow(blankValues());

    const insertedPayload = mockInsert.mock.calls[0][0];
    expect(insertedPayload.bill_no).toBeNull();
    expect(insertedPayload.loaded_qty).toBeNull();
    expect(insertedPayload.bill_date).toBeNull();
  });

  it("returns a write-failed error when the insert fails", async () => {
    mockSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const { addStatementOfBillRow } = await import("./add-statement-of-bill-row");

    const result = await addStatementOfBillRow(blankValues());

    expect(result).toEqual({ success: false, error: "Could not add the row. Please try again." });
  });
});
