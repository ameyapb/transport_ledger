import { format, isValid, parseISO } from "date-fns";

const DISPLAY_DATE_FORMAT = "dd.MM.yyyy";

export function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return "";
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return "";
  return format(parsed, DISPLAY_DATE_FORMAT);
}
