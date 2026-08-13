export function computeBillAmount(
  vehicleQnt: number | null,
  rate: number | null,
  rtkm: number | null,
): number {
  const qty = vehicleQnt ?? 0;
  const tripRate = rate ?? 0;
  if (rtkm !== null && rtkm > 0) {
    return qty * tripRate * rtkm;
  }
  return qty * tripRate;
}

export function computeShortAmount(shortQty: number | null, shortageRate: number | null): number {
  return (shortQty ?? 0) * (shortageRate ?? 0);
}

export function computeTollShort(cashToll: number | null, cashTollReceived: number | null): number {
  return (cashToll ?? 0) - (cashTollReceived ?? 0);
}
