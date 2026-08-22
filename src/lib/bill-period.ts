import { formatDisplayDate } from "@/lib/format-date";

export function formatBillPeriod(periodFrom: string | null, periodTo: string | null): string {
  if (!periodFrom || !periodTo) return "";
  return `${formatDisplayDate(periodFrom)} TO ${formatDisplayDate(periodTo)}`;
}
