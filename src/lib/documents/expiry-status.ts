import { differenceInCalendarDays, isValid, parseISO, startOfDay } from "date-fns";

export type DocumentDateStatus = "expired" | "warning" | "ok" | "none";

function parseDateOnly(value: string): Date | null {
  if (value.trim().length === 0) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function bucketExpiryStatus(dateValue: string, warnDays: number): DocumentDateStatus {
  const targetDate = parseDateOnly(dateValue);
  if (targetDate === null) return "none";

  const daysUntilTarget = differenceInCalendarDays(targetDate, startOfDay(new Date()));

  if (daysUntilTarget < 0) return "expired";
  if (warnDays > 0 && daysUntilTarget <= warnDays) return "warning";
  return "ok";
}
