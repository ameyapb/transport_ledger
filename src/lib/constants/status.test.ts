import { describe, expect, it } from "vitest";
import { bucketPaymentStatus, PAYMENT_STATUS } from "./status";

describe("bucketPaymentStatus", () => {
  it("buckets 'Partial Paid' as partial, not paid (fixes POC's paid-before-partial bug)", () => {
    expect(bucketPaymentStatus("Partial Paid")).toBe(PAYMENT_STATUS.PARTIAL);
  });

  it("buckets 'Payment Received' as paid", () => {
    expect(bucketPaymentStatus("Payment Received")).toBe(PAYMENT_STATUS.PAID);
  });

  it("buckets 'Payment Pending' and blank as pending", () => {
    expect(bucketPaymentStatus("Payment Pending")).toBe(PAYMENT_STATUS.PENDING);
    expect(bucketPaymentStatus("")).toBe(PAYMENT_STATUS.PENDING);
  });
});
