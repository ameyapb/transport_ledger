import { describe, expect, it } from "vitest";
import { bucketBillingStatus, BILLING_STATUS } from "./status";

describe("bucketBillingStatus", () => {
  it("buckets 'Partial Paid' as partial, not paid (fixes POC's paid-before-partial bug)", () => {
    expect(bucketBillingStatus("Partial Paid")).toBe(BILLING_STATUS.PARTIAL);
  });

  it("buckets 'Payment Received' as paid", () => {
    expect(bucketBillingStatus("Payment Received")).toBe(BILLING_STATUS.PAID);
  });

  it("buckets 'Payment Pending' and blank as pending", () => {
    expect(bucketBillingStatus("Payment Pending")).toBe(BILLING_STATUS.PENDING);
    expect(bucketBillingStatus("")).toBe(BILLING_STATUS.PENDING);
  });

  it("buckets 'Not Applicable' as its own bucket, not pending", () => {
    expect(bucketBillingStatus("Not Applicable")).toBe(BILLING_STATUS.NOT_APPLICABLE);
  });
});
