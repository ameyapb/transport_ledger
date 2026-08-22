import { formatDisplayDate } from "@/lib/format-date";

export function formatRunsheetBillPeriod(periodFrom: string | null, periodTo: string | null): string {
  if (!periodFrom || !periodTo) return "";
  return `${formatDisplayDate(periodFrom)} TO ${formatDisplayDate(periodTo)}`;
}
