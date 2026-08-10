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
