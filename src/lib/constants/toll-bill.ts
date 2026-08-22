export const TOLL_BILL_REVERSE_CHARGE_OPTIONS = ["YES", "NO"] as const;
export type TollBillReverseCharge = (typeof TOLL_BILL_REVERSE_CHARGE_OPTIONS)[number];
export const TOLL_BILL_DEFAULT_REVERSE_CHARGE: TollBillReverseCharge = "YES";
export const TOLL_BILL_DEFAULT_GSTIN_NA_LABEL = "Not Applicable";
export const TOLL_BILL_DEFAULT_HSN_SAC = "9965";
export const TOLL_BILL_LINE_ITEM_PRODUCT = "TOLL";

export const TOLL_BILL_FIELD_LABELS = {
  billNo: "Bill No.",
  date: "Date",
  vendorCode: "Vendor Code",
  supplierName: "Supplier Name",
  supplierAddress: "ADDRESS",
  siteAddress: "ADDRESS",
  gstinNa: "GSTIN Number (buyer)",
  gstinNumber: "GSTIN Number",
  reverseCharge: "Reverse Charge Applicable",
  placeOfSupply: "Place of Supply",
  periodFrom: "Bill For the Period - From",
  periodTo: "Bill For the Period - To",
  hsnSac: "HSN / SAC",
} as const;

export const TOLL_BILL_VALIDATION_ERROR_MISSING_IDENTIFIER = "Enter Bill No.";
export const TOLL_BILL_VALIDATION_ERROR_MISSING_SUPPLIER = "Supplier Name is required.";
export const TOLL_BILL_VALIDATION_ERROR_MISSING_LINE_ITEM =
  "Add at least one line item with a tanker number or challan number and a non-zero toll amount.";

const TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX = "Challan ";

export function buildTollBillLineItemPaymentDetails(challanNo: string): string {
  const trimmed = challanNo.trim();
  return trimmed.length === 0
    ? TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX
    : `${TOLL_BILL_PAYMENT_DETAILS_CHALLAN_PREFIX}${trimmed}`;
}

export const SAVE_TOLL_BILL_ACTION_LOG_LABEL = "save_toll_bill";
export const SAVE_TOLL_BILL_ERROR_WRITE_FAILED = "Could not save the bill. Please try again.";
export const UPDATE_TOLL_BILL_ACTION_LOG_LABEL = "update_toll_bill";
export const UPDATE_TOLL_BILL_ERROR_WRITE_FAILED = "Could not update the bill. Please try again.";
export const UPDATE_TOLL_BILL_ERROR_NOT_FOUND = "Toll bill not found or already deleted.";
