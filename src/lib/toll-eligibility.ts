export function isTollApplicable(
  loadedFrom: string,
  loadingPartyName: string,
  eligibleLocations: string[],
  eligibleTenders: string[],
): boolean {
  const normalizedFrom = loadedFrom.trim().toUpperCase();
  if (eligibleLocations.some((location) => location.trim().toUpperCase() === normalizedFrom)) {
    return true;
  }

  const normalizedParty = loadingPartyName.trim();
  return eligibleTenders.some((tender) => tender.trim() === normalizedParty);
}
