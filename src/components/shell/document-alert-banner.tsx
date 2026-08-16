"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DOCUMENT_ALERT_DISMISSED_STORAGE_KEY,
  formatDocumentAlertBannerCopy,
} from "@/lib/constants/documents-ui";

type DocumentAlertBannerProps = {
  expiredCount: number;
  warningCount: number;
  warnDays: number;
};

type DismissedCounts = { expiredCount: number; warningCount: number };

function readDismissedCounts(): DismissedCounts | null {
  const raw = window.sessionStorage.getItem(DOCUMENT_ALERT_DISMISSED_STORAGE_KEY);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as DismissedCounts;
  } catch {
    return null;
  }
}

export function DocumentAlertBanner({ expiredCount, warningCount, warnDays }: DocumentAlertBannerProps) {
  // sessionStorage is unavailable during server render, so dismissal state
  // is resolved client-side only, after mount (same pattern as document-cell.tsx).
  const [hasMounted, setHasMounted] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    setHasMounted(true);
    const dismissed = readDismissedCounts();
    setIsDismissed(
      dismissed !== null && dismissed.expiredCount === expiredCount && dismissed.warningCount === warningCount,
    );
  }, [expiredCount, warningCount]);

  const hasAlerts = expiredCount > 0 || warningCount > 0;
  if (!hasMounted || !hasAlerts || isDismissed) {
    return null;
  }

  function handleDismiss() {
    window.sessionStorage.setItem(
      DOCUMENT_ALERT_DISMISSED_STORAGE_KEY,
      JSON.stringify({ expiredCount, warningCount }),
    );
    setIsDismissed(true);
  }

  return (
    <div className="flex items-center justify-between gap-4 border-b border-border bg-destructive/10 px-6.5 py-2.5 text-[13px] text-destructive">
      <span>{formatDocumentAlertBannerCopy(expiredCount, warningCount, warnDays)}</span>
      <div className="flex shrink-0 items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link href="/documents">View Documents</Link>
        </Button>
        <Button variant="ghost" size="sm" onClick={handleDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
  );
}
