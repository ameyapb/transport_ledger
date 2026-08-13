export const COMPANY_NAME_OPTIONS = ["SDC", "SGC", "SSL"] as const;

export const CHALLAN_STATUS_OPTIONS = [
  "Pending",
  "Received by WhatsApp",
  "Received by Email",
  "Hard Copy Received",
] as const;

export const TOLL_PAYMENT_STATUS_OPTIONS = [
  "Payment Pending",
  "Partial Paid",
  "Payment Received",
] as const;

export const TOLL_STATUS_OPTIONS = ["Claimed", "Not Claimed", "Not Applicable"] as const;

export const PAYMENT_STATUS_BASE_OPTIONS = [
  "Payment Pending",
  "Partial Paid",
  "Payment Received",
] as const;

export const PAYMENT_STATUS_TOLL_REIMBURSEMENT_OPTION = "Toll Reimbursement Pending";

export const VEHICLE_QNT_UNIT = {
  KL: "KL",
  MT: "MT",
} as const;

export const VEHICLE_QNT_UNIT_STEP: Record<string, number> = {
  [VEHICLE_QNT_UNIT.KL]: 1,
  [VEHICLE_QNT_UNIT.MT]: 0.01,
};

export const NOT_APPLICABLE_LABEL = "Not Applicable";

export const OTHER_OPTION_LABEL = "Other — add new…";

export const LR_NO_PLACEHOLDER = "Party loads only…";
