export const NOT_SET_LABEL = "Not set";
export const NOT_APPLICABLE_VALUE_LABEL = "N/A";

export function displayTextOrNotSet(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : NOT_SET_LABEL;
}

export function displayRtkmOrNotSet(rtkm: number | null): string {
  return rtkm !== null && rtkm > 0 ? `${rtkm} km` : NOT_SET_LABEL;
}

export function formatVehicleQnt(vehicleQnt: number | null, vehicleQntUnit: string | null | undefined): string {
  if (vehicleQnt === null) return "";
  return vehicleQntUnit ? `${vehicleQnt} ${vehicleQntUnit}` : `${vehicleQnt}`;
}

export function displayVehicleQntOrNotSet(
  vehicleQnt: number | null,
  vehicleQntUnit: string | null | undefined,
): string {
  const formatted = formatVehicleQnt(vehicleQnt, vehicleQntUnit);
  return formatted.length > 0 ? formatted : NOT_SET_LABEL;
}
