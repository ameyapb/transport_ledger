const ONES = [
  "ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE",
  "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN",
  "SEVENTEEN", "EIGHTEEN", "NINETEEN",
];
const TENS = [
  "", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY",
];

const PAISE_PER_RUPEE = 100;
const LAKH = 100000;
const CRORE = 10000000;
const THOUSAND = 1000;
const HUNDRED = 100;

function twoDigitsToWords(value: number): string {
  if (value < 20) return ONES[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return ones === 0 ? TENS[tens] : `${TENS[tens]} ${ONES[ones]}`;
}

function threeDigitsToWords(value: number): string {
  const hundreds = Math.floor(value / HUNDRED);
  const remainder = value % HUNDRED;
  if (hundreds === 0) return twoDigitsToWords(remainder);
  const hundredsPart = `${ONES[hundreds]} HUNDRED`;
  return remainder === 0 ? hundredsPart : `${hundredsPart} ${twoDigitsToWords(remainder)}`;
}

function integerToWords(value: number): string {
  if (value === 0) return "ZERO";

  const crores = Math.floor(value / CRORE);
  const afterCrores = value % CRORE;
  const lakhs = Math.floor(afterCrores / LAKH);
  const afterLakhs = afterCrores % LAKH;
  const thousands = Math.floor(afterLakhs / THOUSAND);
  const hundreds = afterLakhs % THOUSAND;

  const parts: string[] = [];
  if (crores > 0) parts.push(`${twoDigitsToWords(crores)} CRORE`);
  if (lakhs > 0) parts.push(`${twoDigitsToWords(lakhs)} LAKH`);
  if (thousands > 0) parts.push(`${twoDigitsToWords(thousands)} THOUSAND`);
  if (hundreds > 0) parts.push(threeDigitsToWords(hundreds));

  return parts.join(" ");
}

export function amountInWords(amount: number): string {
  const isNegative = amount < 0;
  const totalPaise = Math.round(Math.abs(amount) * PAISE_PER_RUPEE);

  let rupees = Math.floor(totalPaise / PAISE_PER_RUPEE);
  let paise = totalPaise % PAISE_PER_RUPEE;

  if (paise >= PAISE_PER_RUPEE) {
    rupees += 1;
    paise = 0;
  }

  const rupeesWords = `${integerToWords(rupees)} RUPEES`;
  const paiseWords = paise > 0 ? ` AND ${twoDigitsToWords(paise)} PAISE` : "";
  const sign = isNegative ? "MINUS " : "";

  return `${sign}${rupeesWords}${paiseWords} ONLY`;
}
