const PLURAL_SUFFIX = "s";
const SINGLE_COUNT = 1;

export function buildImportSummary(insertedCount: number, duplicateCount: number): string {
  const entryWord = insertedCount === SINGLE_COUNT ? "entry" : "entries";
  const base = `Imported ${insertedCount} ${entryWord}`;

  if (duplicateCount === 0) return base;

  const duplicateWord = duplicateCount === SINGLE_COUNT ? "duplicate" : `duplicate${PLURAL_SUFFIX}`;
  return `${base}, skipped ${duplicateCount} ${duplicateWord}`;
}
