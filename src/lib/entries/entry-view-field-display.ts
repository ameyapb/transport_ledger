export const NOT_SET_LABEL = "Not set";
export const NOT_APPLICABLE_VALUE_LABEL = "N/A";

export function displayTextOrNotSet(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : NOT_SET_LABEL;
}

export function displayRtkmOrNotSet(rtkm: number | null): string {
  return rtkm !== null && rtkm > 0 ? `${rtkm} km` : NOT_SET_LABEL;
}
