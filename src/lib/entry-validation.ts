export function checkMinimumIdentification(
  vehicleNo: string,
  shipmentNo: string,
  lrNo: string,
): boolean {
  return [vehicleNo, shipmentNo, lrNo].some((value) => value.trim().length > 0);
}

export function isNewVehicle(vehicleNo: string, knownVehicles: string[]): boolean {
  const normalized = vehicleNo.trim().toUpperCase();
  return !knownVehicles.some((known) => known.trim().toUpperCase() === normalized);
}

export function isNewDriver(driverName: string, knownDrivers: string[]): boolean {
  const normalized = driverName.trim().toUpperCase();
  return !knownDrivers.some((known) => known.trim().toUpperCase() === normalized);
}

export function isLicenseMissing(licenseNo: string): boolean {
  return licenseNo.trim().length === 0;
}
