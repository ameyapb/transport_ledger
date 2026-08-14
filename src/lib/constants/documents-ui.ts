import type { DocumentDateStatus } from "@/lib/documents/expiry-status";

export const DOC_CELL_DEBOUNCE_MS = 500;

export const DOCUMENT_STATUS_BADGE_VARIANT: Record<DocumentDateStatus, "expired" | "warning" | undefined> = {
  expired: "expired",
  warning: "warning",
  ok: undefined,
  none: undefined,
};

export const DOCUMENT_STATUS_LABEL: Record<DocumentDateStatus, string> = {
  expired: "Expired",
  warning: "Warning",
  ok: "OK",
  none: "",
};
