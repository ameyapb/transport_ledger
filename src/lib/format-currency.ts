const INDIAN_RUPEE_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatCurrency(amountInRupees: number | null): string {
  return INDIAN_RUPEE_FORMATTER.format(amountInRupees ?? 0);
}
