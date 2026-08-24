import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER } from "@/lib/constants/auth";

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

describe("updateRunsheetBillPayment", () => {
  beforeEach(() => {
    mockRunsheetEq.mockReset();
    mockRunsheetUpdate.mockClear();
    mockSobEq.mockReset();
    mockSobUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects an unauthorized caller without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "other-1", role: USER_ROLE_OTHER });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Payment Received",
      amountReceived: "1000",
      paymentDetails: "cash",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("updates the bill then cascades the same payload to its linked statement_of_bills row", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Payment Received",
      amountReceived: "1000",
      paymentDetails: "cash via cheque",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenNthCalledWith(1, "runsheet_bills");
    expect(mockRunsheetUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 1000,
      payment_details: "CASH VIA CHEQUE",
    });
    expect(mockRunsheetEq).toHaveBeenCalledWith("id", "bill-1");

    expect(mockFrom).toHaveBeenNthCalledWith(2, "statement_of_bills");
    expect(mockSobUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 1000,
      payment_details: "CASH VIA CHEQUE",
    });
    expect(mockSobEq).toHaveBeenCalledWith("linked_runsheet_bill_id", "bill-1");
  });

  it("returns a write-failed error and does not touch statement_of_bills when the bill update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    const result = await updateRunsheetBillPayment({
      id: "bill-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "Could not update payment status. Please try again." });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it("omits amt_received/payment_details when left blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockRunsheetEq.mockResolvedValue({ error: null });
    mockSobEq.mockResolvedValue({ error: null });
    const { updateRunsheetBillPayment } = await import("./update-runsheet-bill-payment");

    await updateRunsheetBillPayment({ id: "bill-1", status: "Partial Paid", amountReceived: "", paymentDetails: "" });

    expect(mockRunsheetUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
    expect(mockSobUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
  });
});
