import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));
const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({ from: mockFrom })),
}));

vi.mock("@/lib/auth/get-current-profile", () => ({
  getCurrentProfile: () => mockGetCurrentProfile(),
}));

describe("updateStatementOfBillPayment", () => {
  beforeEach(() => {
    mockEq.mockReset();
    mockUpdate.mockClear();
    mockFrom.mockClear();
    mockGetCurrentProfile.mockReset();
  });

  it("rejects when there is no authenticated user, without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "upi",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("rejects an 'other' role user without touching the database", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_OTHER });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "You are not authorized to perform this action." });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("allows a user role to update payment", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "user-1", role: USER_ROLE_USER });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "2500",
      paymentDetails: "cheque",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("statement_of_bills");
    expect(mockEq).toHaveBeenCalledWith("id", "row-1");
  });

  it("writes payment_status uppercased along with amount and details", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "neft ref 123",
    });

    expect(mockUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 5000,
      payment_details: "NEFT REF 123",
    });
  });

  it("omits amt_received and payment_details from the update when both are left blank", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "   ",
      paymentDetails: "",
    });

    expect(mockUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID" });
  });

  it("returns a write-failed error when the update fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: false, error: "Could not update payment. Please try again." });
  });
});
