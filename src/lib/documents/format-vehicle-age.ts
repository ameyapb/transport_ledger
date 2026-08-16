import { differenceInMonths, differenceInYears, isValid, parseISO } from "date-fns";

function pluralize(value: number, unit: string): string {
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

export function formatVehicleAge(regDateValue: string): string | null {
  if (regDateValue.trim().length === 0) return null;

  const regDate = parseISO(regDateValue);
  if (!isValid(regDate)) return null;

  const today = new Date();
  const years = differenceInYears(today, regDate);
  const totalMonths = differenceInMonths(today, regDate);
  const months = totalMonths - years * 12;

  if (years === 0) {
    return `${pluralize(totalMonths, "month")} old`;
  }
  if (months === 0) {
    return `${pluralize(years, "year")} old`;
  }
  return `${pluralize(years, "year")}, ${pluralize(months, "month")} old`;
}
