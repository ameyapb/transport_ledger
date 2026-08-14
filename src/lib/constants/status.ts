import type { VariantProps } from "class-variance-authority";
import type { badgeVariants } from "@/components/ui/badge";
import { NOT_APPLICABLE_LABEL } from "@/lib/constants/entry-form";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export const BILLING_STATUS = {
  PAID: "paid",
  PARTIAL: "partial",
  PENDING: "pending",
  NOT_APPLICABLE: "not_applicable",
} as const;

export type BillingStatus = (typeof BILLING_STATUS)[keyof typeof BILLING_STATUS];

export const BILLING_STATUS_LABEL: Record<BillingStatus, string> = {
  [BILLING_STATUS.PAID]: "Paid",
  [BILLING_STATUS.PARTIAL]: "Partial",
  [BILLING_STATUS.PENDING]: "Pending",
  [BILLING_STATUS.NOT_APPLICABLE]: NOT_APPLICABLE_LABEL,
};

// Deliberate status color-coding (red = pending, amber/primary = partial, green = paid), not an error style.
export const BILLING_STATUS_BADGE_VARIANT: Record<BillingStatus, BadgeVariant> = {
  [BILLING_STATUS.PAID]: BILLING_STATUS.PAID,
  [BILLING_STATUS.PARTIAL]: BILLING_STATUS.PARTIAL,
  [BILLING_STATUS.PENDING]: BILLING_STATUS.PENDING,
  [BILLING_STATUS.NOT_APPLICABLE]: "secondary",
};

export function bucketBillingStatus(status: string): BillingStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === NOT_APPLICABLE_LABEL.toLowerCase()) return BILLING_STATUS.NOT_APPLICABLE;
  if (normalized.includes("partial")) return BILLING_STATUS.PARTIAL;
  if (normalized.includes("paid") || normalized.includes("received") || normalized.includes("done")) {
    return BILLING_STATUS.PAID;
  }
  return BILLING_STATUS.PENDING;
}
