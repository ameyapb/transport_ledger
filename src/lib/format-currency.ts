const INDIAN_RUPEE_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatCurrency(amountInRupees: number): string {
  return INDIAN_RUPEE_FORMATTER.format(amountInRupees);
}
