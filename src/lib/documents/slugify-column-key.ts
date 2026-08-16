const NON_ALPHANUMERIC_RUN_PATTERN = /[^a-zA-Z0-9]+/;

export function slugifyColumnKey(label: string): string {
  const words = label
    .trim()
    .split(NON_ALPHANUMERIC_RUN_PATTERN)
    .filter((word) => word.length > 0);

  if (words.length === 0) {
    return "";
  }

  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index === 0) {
        return lower;
      }
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join("");
}
