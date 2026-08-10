export const PAYMENT_STATUS = {
  PAID: "paid",
  PARTIAL: "partial",
  PENDING: "pending",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  [PAYMENT_STATUS.PAID]: "Paid",
  [PAYMENT_STATUS.PARTIAL]: "Partial",
  [PAYMENT_STATUS.PENDING]: "Pending",
};

export const PAYMENT_STATUS_BADGE_VARIANT: Record<PaymentStatus, PaymentStatus> = {
  [PAYMENT_STATUS.PAID]: PAYMENT_STATUS.PAID,
  [PAYMENT_STATUS.PARTIAL]: PAYMENT_STATUS.PARTIAL,
  [PAYMENT_STATUS.PENDING]: PAYMENT_STATUS.PENDING,
};

export function bucketPaymentStatus(status: string): PaymentStatus {
  const normalized = status.toLowerCase();
  if (normalized.includes("partial")) return PAYMENT_STATUS.PARTIAL;
  if (normalized.includes("paid") || normalized.includes("received") || normalized.includes("done")) {
    return PAYMENT_STATUS.PAID;
  }
  return PAYMENT_STATUS.PENDING;
}
