import { format, isValid, parseISO } from "date-fns";

const DISPLAY_DATE_FORMAT = "dd.MM.yyyy";
const DISPLAY_DATE_TIME_FORMAT = "dd.MM.yyyy HH:mm";

export function formatDisplayDate(isoDate: string | null): string {
  if (!isoDate) return "";
  const parsed = parseISO(isoDate);
  if (!isValid(parsed)) return "";
  return format(parsed, DISPLAY_DATE_FORMAT);
}

export function formatDisplayDateTime(isoDateTime: string | null): string {
  if (!isoDateTime) return "";
  const parsed = parseISO(isoDateTime);
  if (!isValid(parsed)) return "";
  return format(parsed, DISPLAY_DATE_TIME_FORMAT);
}
