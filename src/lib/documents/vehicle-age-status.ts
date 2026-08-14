import { addMonths, addYears, isValid, parseISO } from "date-fns";
import type { DocumentDateStatus } from "./expiry-status";

const VEHICLE_AGE_EXPIRED_THRESHOLD_YEARS = 8;
const VEHICLE_AGE_WARNING_WINDOW_MONTHS = 3;

function parseDateOnly(value: string): Date | null {
  if (value.trim().length === 0) return null;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function bucketVehicleAgeStatus(regDateValue: string, ignoreAge: boolean): DocumentDateStatus {
  if (ignoreAge) return "none";

  const regDate = parseDateOnly(regDateValue);
  if (regDate === null) return "none";

  const today = new Date();
  const expiredAtDate = addYears(regDate, VEHICLE_AGE_EXPIRED_THRESHOLD_YEARS);
  const warningStartsAtDate = addMonths(expiredAtDate, -VEHICLE_AGE_WARNING_WINDOW_MONTHS);

  if (today >= expiredAtDate) return "expired";
  if (today >= warningStartsAtDate) return "warning";
  return "ok";
}
