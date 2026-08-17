import type { DocumentDateStatus } from "@/lib/documents/expiry-status";

export const DOC_CELL_DEBOUNCE_MS = 500;

export const NEWLY_ADDED_DOC_ROW_CLASS_NAME = "bg-primary/10 shadow-[inset_3px_0_0_var(--primary)]";

export const DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | "ok" | undefined> = {
  expired: "expired",
  warning: "warning",
  ok: "ok",
  none: undefined,
};

export const DOCUMENT_STATUS_LABEL: Record<DocumentDateStatus, string> = {
  expired: "Expired",
  warning: "Warning",
  ok: "OK",
  none: "",
};

export const DOCUMENT_ALERT_DISMISSED_STORAGE_KEY = "manifest-ledger:document-alert-dismissed";

const DOCUMENT_ALERT_BANNER_SUFFIX = "vehicle documents and insurance need attention";

export function formatDocumentAlertBannerCopy(expiredCount: number, warningCount: number, warnDays: number): string {
  if (expiredCount > 0) {
    return `${expiredCount} expired, ${warningCount} renewing within ${warnDays} days, ${DOCUMENT_ALERT_BANNER_SUFFIX}`;
  }
  return `${warningCount} renewing within ${warnDays} days, ${DOCUMENT_ALERT_BANNER_SUFFIX}`;
}

export const DOC_STATUS_FILTER_LABELS = {
  all: "All",
  expired: "Expired",
  warning: "Warning",
  ok: "OK",
} as const;

export type DocStatusFilterValue = keyof typeof DOC_STATUS_FILTER_LABELS;
