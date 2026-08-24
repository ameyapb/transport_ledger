import { beforeEach, describe, expect, it, vi } from "vitest";
import { USER_ROLE_ADMIN, USER_ROLE_OTHER, USER_ROLE_USER } from "@/lib/constants/auth";

const mockEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockEq }));
const mockSelectSingle = vi.fn();
const mockSelectEq = vi.fn(() => ({ single: mockSelectSingle }));
const mockSelect = vi.fn(() => ({ eq: mockSelectEq }));
const mockCascadeEq = vi.fn();
const mockCascadeUpdate = vi.fn(() => ({ eq: mockCascadeEq }));

const mockFrom = vi.fn((table: string) => {
  if (table === "statement_of_bills") {
    return { update: mockUpdate, select: mockSelect };
  }
  return { update: mockCascadeUpdate };
});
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
    mockSelectSingle.mockReset();
    mockSelectEq.mockClear();
    mockSelect.mockClear();
    mockCascadeEq.mockReset();
    mockCascadeUpdate.mockClear();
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
    mockSelectSingle.mockResolvedValue({ data: { linked_runsheet_bill_id: null, linked_toll_bill_id: null }, error: null });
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
    mockSelectSingle.mockResolvedValue({ data: { linked_runsheet_bill_id: null, linked_toll_bill_id: null }, error: null });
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
    mockSelectSingle.mockResolvedValue({ data: { linked_runsheet_bill_id: null, linked_toll_bill_id: null }, error: null });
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
    mockSelectSingle.mockResolvedValue({ data: { linked_runsheet_bill_id: null, linked_toll_bill_id: null }, error: null });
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

  it("cascades to the linked runsheet bill when linked_runsheet_bill_id is set", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_runsheet_bill_id: "runsheet-1", linked_toll_bill_id: null },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "neft ref 123",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).toHaveBeenCalledWith("statement_of_bills");
    expect(mockFrom).toHaveBeenCalledWith("runsheet_bills");
    expect(mockCascadeUpdate).toHaveBeenCalledWith({
      payment_status: "PAYMENT RECEIVED",
      amt_received: 5000,
      payment_details: "NEFT REF 123",
    });
    expect(mockCascadeEq).toHaveBeenCalledWith("id", "runsheet-1");
  });

  it("cascades to the linked toll bill when linked_toll_bill_id is set", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_runsheet_bill_id: null, linked_toll_bill_id: "toll-1" },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(mockFrom).toHaveBeenCalledWith("toll_bills");
    expect(mockCascadeUpdate).toHaveBeenCalledWith({ payment_status: "PARTIAL PAID", amt_received: 500 });
    expect(mockCascadeEq).toHaveBeenCalledWith("id", "toll-1");
  });

  it("does not attempt a cascade when the row has no linked bill", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({ data: { linked_runsheet_bill_id: null, linked_toll_bill_id: null }, error: null });
    mockEq.mockResolvedValue({ error: null });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Partial Paid",
      amountReceived: "500",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: true });
    expect(mockFrom).not.toHaveBeenCalledWith("runsheet_bills");
    expect(mockFrom).not.toHaveBeenCalledWith("toll_bills");
  });

  it("still succeeds (row already saved) when the cascade write itself fails", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "admin-1", role: USER_ROLE_ADMIN });
    mockSelectSingle.mockResolvedValue({
      data: { linked_runsheet_bill_id: "runsheet-1", linked_toll_bill_id: null },
      error: null,
    });
    mockEq.mockResolvedValue({ error: null });
    mockCascadeEq.mockResolvedValue({ error: { message: "boom" } });
    const { updateStatementOfBillPayment } = await import("./update-statement-of-bill-payment");

    const result = await updateStatementOfBillPayment({
      id: "row-1",
      status: "Payment Received",
      amountReceived: "5000",
      paymentDetails: "",
    });

    expect(result).toEqual({ success: true });
  });
});
